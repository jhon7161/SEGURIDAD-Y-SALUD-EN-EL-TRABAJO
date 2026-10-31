-- ============================================================================
-- VAMOSTIO · Solicitudes de documentos a empleados
-- ============================================================================
-- Regla de negocio: los USUARIOS NORMALES solo pueden realizar POST de los
-- documentos que LE SOLICITEN en su empresa. Los administradores de empresa
-- (company_admin / acceso tenant_wide) pueden gestionar documentos libremente.
--
-- Diseño (seguridad anidada, sin repetir lógica en el backend):
--   1) Tabla hr.document_requests (quién solicita, a qué empleado, qué tipo).
--   2) hr.employee_documents.request_id vincula el documento a su solicitud.
--   3) El aislamiento de tenant sigue en RLS (documents_member_write original).
--   4) La restricción "solo lo solicitado" se aplica con un trigger BEFORE
--      INSERT/UPDATE (los triggers SÍ ven NEW; el WITH CHECK de RLS no resuelve
--      NEW dentro de una subconsulta EXISTS en esta versión de Postgres).
-- ============================================================================

-- Estado de una solicitud de documento
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                 WHERE t.typname = 'document_request_status' AND n.nspname = 'app') THEN
    CREATE TYPE app.document_request_status AS ENUM ('pending', 'fulfilled', 'rejected', 'canceled');
  END IF;
END $$;

CREATE TABLE hr.document_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id   uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  requested_by  uuid REFERENCES auth.users(id),
  document_type text NOT NULL,
  status        app.document_request_status NOT NULL DEFAULT 'pending',
  due_date      date,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

-- Vincular el documento subido con la solicitud que lo originó (trazabilidad).
ALTER TABLE hr.employee_documents
  ADD COLUMN IF NOT EXISTS request_id uuid REFERENCES hr.document_requests(id);

CREATE INDEX idx_document_requests_tenant       ON hr.document_requests (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_document_requests_employee     ON hr.document_requests (tenant_id, employee_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_document_requests_pending      ON hr.document_requests (tenant_id, employee_id, document_type) WHERE status = 'pending' AND deleted_at IS NULL;
CREATE INDEX idx_employee_documents_request     ON hr.employee_documents (request_id) WHERE deleted_at IS NULL;

ALTER TABLE hr.document_requests      ENABLE ROW LEVEL SECURITY;

-- ¿Hay una solicitud pendiente para este empleado + tipo, y el empleado es el
-- usuario actual? (Reutilizable desde el backend para UI/validaciones.)
CREATE OR REPLACE FUNCTION app.is_document_requested(p_employee_id uuid, p_document_type text)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hr.document_requests dr
    JOIN hr.employees e ON e.id = dr.employee_id
    WHERE dr.tenant_id   = app.current_tenant_id()
      AND dr.employee_id = p_employee_id
      AND dr.document_type = p_document_type
      AND dr.status = 'pending'
      AND dr.deleted_at IS NULL
      AND e.user_id = app.current_user_id()
  );
$$;

-- ---------------------------------------------------------------------------
-- Políticas de hr.document_requests
-- ---------------------------------------------------------------------------
-- Lectura: admins de la empresa o el empleado dueño de la solicitud.
CREATE POLICY document_requests_member_select ON hr.document_requests
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_tenant_wide_access()
      OR app.is_company_admin()
      OR EXISTS (
        SELECT 1 FROM hr.employees e
        WHERE e.id = employee_id AND e.user_id = app.current_user_id()
      )
    )
  );

-- Escritura (alta/cierre de solicitudes): solo admins de la empresa.
CREATE POLICY document_requests_admin_write ON hr.document_requests
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_tenant_wide_access() OR app.is_company_admin())
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_tenant_wide_access() OR app.is_company_admin())
  );

-- ---------------------------------------------------------------------------
-- Restricción "solo documentos solicitados" para USUARIOS NORMALES.
-- Trigger BEFORE INSERT/UPDATE: los admins pasan libres; el usuario normal
-- solo si existe una solicitud pendiente para ese empleado + tipo.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.enforce_requested_document()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_req_id uuid;
BEGIN
  -- Administradores de empresa: pueden gestionar documentos libremente.
  IF app.has_tenant_wide_access() OR app.is_company_admin() THEN
    RETURN NEW;
  END IF;

  -- Usuario normal: exigir y CONSUMIR una solicitud pendiente para ese empleado + tipo.
  SELECT dr.id INTO v_req_id
  FROM hr.document_requests dr
  JOIN hr.employees e ON e.id = dr.employee_id
  WHERE dr.tenant_id   = app.current_tenant_id()
    AND dr.employee_id = NEW.employee_id
    AND dr.document_type = NEW.document_type
    AND dr.status = 'pending'
    AND dr.deleted_at IS NULL
    AND e.user_id = app.current_user_id()
  ORDER BY dr.created_at
  LIMIT 1;

  IF v_req_id IS NULL THEN
    RAISE EXCEPTION 'document_not_requested: solo puedes subir documentos que te hayan solicitado'
      USING ERRCODE = '42501';
  END IF;

  -- Cerrar el ciclo: marcar la solicitud como cumplida y vincular el documento.
  UPDATE hr.document_requests
     SET status = 'fulfilled', updated_at = now()
   WHERE id = v_req_id;
  NEW.request_id := v_req_id;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_employee_documents_requested ON hr.employee_documents;
CREATE TRIGGER trg_employee_documents_requested
  BEFORE INSERT OR UPDATE ON hr.employee_documents
  FOR EACH ROW EXECUTE FUNCTION app.enforce_requested_document();
