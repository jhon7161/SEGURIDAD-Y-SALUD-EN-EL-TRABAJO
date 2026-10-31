-- ============================================================================
-- VAMOSTIO · Perfiles de cargo, requisitos documentales y novedades
-- ============================================================================
-- Objetivos:
--   1) Definir perfiles de cargo (ej. Médico) con un PDF y una lista dinámica
--      de diplomas/cursos/certificados exigidos.
--   2) Asignar el perfil al colaborador. Los requisitos se calculan contra el
--      perfil, así que cualquier requisito nuevo aplica automáticamente a
--      todos los colaboradores con ese perfil.
--   3) Permitir que el colaborador suba el documento de cada requisito.
--   4) Registrar novedades (incapacidad, licencia, permiso, etc.) con su
--      documento, notificar al coordinador y guardar aprobación/rechazo.
--   5) Notificaciones internas para coordinadores y colaboradores.
--
-- Seguridad:
--   - app_backend sigue sujeto a RLS.
--   - El colaborador solo ve sus propios documentos, novedades y notificaciones.
--   - Los revisores ven las novedades de las sedes a las que tienen acceso.
--   - El trigger existente de documentos solicitados se amplía: un colaborador
--     puede subir un documento cuando corresponde a un requisito de SU perfil.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Catálogos nuevos
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'job_requirement_kind' AND n.nspname = 'app'
  ) THEN
    CREATE TYPE app.job_requirement_kind AS ENUM (
      'diploma', 'curso', 'certificado', 'experiencia', 'otro'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'employee_request_type' AND n.nspname = 'app'
  ) THEN
    CREATE TYPE app.employee_request_type AS ENUM (
      'incapacidad', 'licencia', 'permiso', 'vacaciones', 'otro'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'employee_request_status' AND n.nspname = 'app'
  ) THEN
    CREATE TYPE app.employee_request_status AS ENUM (
      'pending', 'approved', 'rejected', 'canceled'
    );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Perfiles de cargo
-- ---------------------------------------------------------------------------
CREATE TABLE hr.job_profiles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text,
  is_active        boolean NOT NULL DEFAULT true,
  pdf_path         text,
  pdf_file_name    text,
  pdf_size_bytes   bigint CHECK (pdf_size_bytes IS NULL OR pdf_size_bytes >= 0),
  pdf_uploaded_at  timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid REFERENCES auth.users(id),
  updated_by       uuid REFERENCES auth.users(id),
  deleted_at       timestamptz,
  CONSTRAINT job_profiles_name_not_blank CHECK (length(btrim(name)) >= 2)
);

CREATE UNIQUE INDEX uq_job_profiles_tenant_name
  ON hr.job_profiles (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
CREATE INDEX idx_job_profiles_tenant
  ON hr.job_profiles (tenant_id)
  WHERE deleted_at IS NULL;

CREATE TABLE hr.job_profile_requirements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  job_profile_id  uuid NOT NULL REFERENCES hr.job_profiles(id) ON DELETE CASCADE,
  name            text NOT NULL,
  kind            app.job_requirement_kind NOT NULL DEFAULT 'otro',
  description     text,
  is_required     boolean NOT NULL DEFAULT true,
  sort_order      integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz,
  CONSTRAINT job_profile_requirements_name_not_blank
    CHECK (length(btrim(name)) >= 2)
);

CREATE UNIQUE INDEX uq_job_profile_requirements_name
  ON hr.job_profile_requirements (job_profile_id, lower(name))
  WHERE deleted_at IS NULL;
CREATE INDEX idx_job_profile_requirements_profile
  ON hr.job_profile_requirements (job_profile_id, sort_order)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Relación del colaborador con su perfil y su coordinador
-- ---------------------------------------------------------------------------
ALTER TABLE hr.employees
  ADD COLUMN IF NOT EXISTS job_profile_id uuid
    REFERENCES hr.job_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS coordinator_employee_id uuid
    REFERENCES hr.employees(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'employees_coordinator_not_self'
      AND conrelid = 'hr.employees'::regclass
  ) THEN
    ALTER TABLE hr.employees
      ADD CONSTRAINT employees_coordinator_not_self
      CHECK (coordinator_employee_id IS NULL OR coordinator_employee_id <> id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_employees_job_profile
  ON hr.employees (tenant_id, job_profile_id)
  WHERE deleted_at IS NULL AND job_profile_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_employees_coordinator
  ON hr.employees (tenant_id, coordinator_employee_id)
  WHERE deleted_at IS NULL AND coordinator_employee_id IS NOT NULL;

-- Vincular cada documento con el requisito del perfil que lo originó.
ALTER TABLE hr.employee_documents
  ADD COLUMN IF NOT EXISTS requirement_id uuid
    REFERENCES hr.job_profile_requirements(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_employee_documents_requirement
  ON hr.employee_documents (tenant_id, employee_id, requirement_id)
  WHERE deleted_at IS NULL AND requirement_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Novedades del colaborador (incapacidad, licencia, permiso, etc.)
-- ---------------------------------------------------------------------------
CREATE TABLE hr.employee_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  site_id         uuid NOT NULL REFERENCES core.sites(id) ON DELETE RESTRICT,
  request_type    app.employee_request_type NOT NULL,
  subject         text,
  description     text,
  start_date      date NOT NULL,
  end_date        date,
  document_path   text NOT NULL,
  document_name   text NOT NULL,
  document_mime   text,
  document_size   bigint CHECK (document_size IS NULL OR document_size >= 0),
  status          app.employee_request_status NOT NULL DEFAULT 'pending',
  reviewed_by     uuid REFERENCES auth.users(id),
  reviewed_at     timestamptz,
  review_notes    text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  CONSTRAINT employee_requests_dates
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_employee_requests_tenant_status
  ON hr.employee_requests (tenant_id, status, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_employee_requests_employee
  ON hr.employee_requests (tenant_id, employee_id, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_employee_requests_site
  ON hr.employee_requests (tenant_id, site_id, status)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Notificaciones internas (bandeja del coordinador y respuesta al colaborador)
-- ---------------------------------------------------------------------------
CREATE TABLE hr.notifications (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  recipient_user_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind               text NOT NULL,
  title              text NOT NULL,
  message            text,
  entity_type        text,
  entity_id          uuid,
  read_at            timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_recipient
  ON hr.notifications (tenant_id, recipient_user_id, created_at DESC);
CREATE INDEX idx_notifications_unread
  ON hr.notifications (tenant_id, recipient_user_id)
  WHERE read_at IS NULL;

-- ---------------------------------------------------------------------------
-- Permisos nuevos
-- ---------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('job_profile.read', 'job_profiles', 'read',
   'Ver perfiles de cargo, sus requisitos y el PDF del perfil.', 'tenant', true),
  ('job_profile.manage', 'job_profiles', 'manage',
   'Crear, actualizar y eliminar perfiles de cargo y sus requisitos.', 'tenant', true),
  ('employee_request.read', 'employee_requests', 'read',
   'Ver las novedades propias y las que puede revisar según su alcance.', 'site', true),
  ('employee_request.create', 'employee_requests', 'create',
   'Reportar novedades propias con su documento de soporte.', 'site', true),
  ('employee_request.review', 'employee_requests', 'review',
   'Aprobar o rechazar novedades de los colaboradores de sus sedes.', 'site', true)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope,
  is_system = EXCLUDED.is_system;

-- Permisos por rol del sistema. No se toca ningún rol personalizado.
-- app.validate_role_permissions exige ser platform admin para modificar roles
-- del sistema; las migraciones se ejecutan sin un usuario autenticado, así que
-- se desactiva el trigger únicamente durante este INSERT y se reactiva en la
-- misma transacción.
ALTER TABLE core.role_permissions
  DISABLE TRIGGER trg_role_permissions_validate;

INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, p.permission_code
FROM (VALUES
  ('company_admin', 'job_profile.read'),
  ('company_admin', 'job_profile.manage'),
  ('company_admin', 'employee_request.read'),
  ('company_admin', 'employee_request.create'),
  ('company_admin', 'employee_request.review'),

  ('site_admin', 'job_profile.read'),
  ('site_admin', 'employee_request.read'),
  ('site_admin', 'employee_request.create'),
  ('site_admin', 'employee_request.review'),

  ('hr_manager', 'job_profile.read'),
  ('hr_manager', 'job_profile.manage'),
  ('hr_manager', 'employee_request.read'),
  ('hr_manager', 'employee_request.create'),
  ('hr_manager', 'employee_request.review'),

  ('sst_manager', 'job_profile.read'),
  ('sst_manager', 'employee_request.read'),
  ('sst_manager', 'employee_request.create'),

  ('supervisor', 'job_profile.read'),
  ('supervisor', 'employee_request.read'),
  ('supervisor', 'employee_request.create'),
  ('supervisor', 'employee_request.review'),

  ('employee', 'job_profile.read'),
  ('employee', 'employee_request.read'),
  ('employee', 'employee_request.create'),

  ('national_hr_manager', 'job_profile.read'),
  ('national_hr_manager', 'employee_request.read'),

  ('national_sst_coordinator', 'job_profile.read'),
  ('national_sst_coordinator', 'employee_request.read'),

  ('auditor', 'job_profile.read'),
  ('auditor', 'employee_request.read')
) AS p(role_code, permission_code)
JOIN core.roles r
  ON r.tenant_id IS NULL
 AND r.code = p.role_code
 AND r.deleted_at IS NULL
JOIN core.permissions perm
  ON perm.code = p.permission_code
ON CONFLICT (role_id, permission_code) DO NOTHING;

ALTER TABLE core.role_permissions
  ENABLE TRIGGER trg_role_permissions_validate;

-- ---------------------------------------------------------------------------
-- Funciones auxiliares (SECURITY DEFINER para evitar fugas por RLS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.is_own_employee(p_employee_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hr.employees e
    WHERE e.id = p_employee_id
      AND e.tenant_id = app.current_tenant_id()
      AND e.user_id = app.current_user_id()
      AND e.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION app.employee_user_id(p_employee_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT e.user_id
  FROM hr.employees e
  WHERE e.id = p_employee_id
    AND e.tenant_id = app.current_tenant_id()
    AND e.deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION app.employee_coordinator_user(p_employee_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.user_id
  FROM hr.employees e
  JOIN hr.employees c ON c.id = e.coordinator_employee_id
  WHERE e.id = p_employee_id
    AND e.tenant_id = app.current_tenant_id()
    AND e.deleted_at IS NULL
    AND c.deleted_at IS NULL
    AND c.user_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION app.reviewer_user_ids(p_tenant_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT m.user_id
  FROM core.memberships m
  JOIN core.membership_roles mr ON mr.membership_id = m.id
  JOIN core.role_permissions rp ON rp.role_id = mr.role_id
  WHERE m.tenant_id = p_tenant_id
    AND p_tenant_id = app.current_tenant_id()
    AND m.status = 'active'
    AND m.deleted_at IS NULL
    AND m.user_id IS NOT NULL
    AND rp.permission_code = 'employee_request.review';
$$;

CREATE OR REPLACE FUNCTION app.job_profile_employee_user_ids(p_job_profile_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT e.user_id
  FROM hr.employees e
  WHERE e.job_profile_id = p_job_profile_id
    AND e.tenant_id = app.current_tenant_id()
    AND e.deleted_at IS NULL
    AND e.user_id IS NOT NULL;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE hr.job_profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.job_profile_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employee_requests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.notifications            ENABLE ROW LEVEL SECURITY;

CREATE POLICY job_profiles_member_select ON hr.job_profiles
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.read')
  );

CREATE POLICY job_profiles_admin_write ON hr.job_profiles
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY job_profile_requirements_member_select ON hr.job_profile_requirements
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.read')
  );

CREATE POLICY job_profile_requirements_admin_write ON hr.job_profile_requirements
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('job_profile.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

-- El colaborador puede insertar documentos propios. El trigger
-- app.enforce_requested_document valida que correspondan a un requisito de su
-- perfil o a una solicitud documental pendiente.
CREATE POLICY documents_self_insert ON hr.employee_documents
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.is_own_employee(employee_id)
  );

CREATE POLICY employee_requests_self_select ON hr.employee_requests
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.is_own_employee(employee_id)
  );

CREATE POLICY employee_requests_reviewer_select ON hr.employee_requests
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

CREATE POLICY employee_requests_self_insert ON hr.employee_requests
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.create')
    AND app.tenant_write_allowed(tenant_id)
    AND app.is_own_employee(employee_id)
    AND status = 'pending'
    AND reviewed_by IS NULL
  );

CREATE POLICY employee_requests_reviewer_update ON hr.employee_requests
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
    AND status IN ('approved', 'rejected', 'canceled')
    AND reviewed_by = app.current_user_id()
  );

CREATE POLICY notifications_self_select ON hr.notifications
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND recipient_user_id = app.current_user_id()
  );

CREATE POLICY notifications_self_update ON hr.notifications
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND recipient_user_id = app.current_user_id()
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND recipient_user_id = app.current_user_id()
  );

CREATE POLICY notifications_member_insert ON hr.notifications
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee_request.create')
      OR app.has_permission('employee_request.review')
      OR app.has_permission('job_profile.manage')
      OR app.has_permission('employee.update')
    )
  );

-- ---------------------------------------------------------------------------
-- Trigger de documentos: requisitos del perfil + solicitudes manuales
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.enforce_requested_document()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_req_id      uuid;
  v_requirement boolean;
BEGIN
  -- Integridad mínima incluso para administradores: el requisito debe ser
  -- de la misma empresa que el documento.
  IF NEW.requirement_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM hr.job_profile_requirements r
      WHERE r.id = NEW.requirement_id
        AND r.tenant_id = NEW.tenant_id
    ) THEN
      RAISE EXCEPTION 'document_requirement_invalid: el requisito no pertenece a la empresa'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Administradores de empresa: pueden gestionar documentos libremente.
  IF app.has_tenant_wide_access() OR app.is_company_admin() THEN
    RETURN NEW;
  END IF;

  -- Gestores documentales (admin de sede, RR. HH., SST): pueden cargar
  -- documentos de los colaboradores dentro de las sedes que administran.
  IF app.has_permission('document.create') THEN
    IF EXISTS (
      SELECT 1
      FROM hr.employees e
      WHERE e.id = NEW.employee_id
        AND e.tenant_id = NEW.tenant_id
        AND e.deleted_at IS NULL
        AND app.is_site_accessible(e.site_id)
    ) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Colaborador: si el documento corresponde a un requisito de SU perfil,
  -- se permite sin necesidad de una solicitud manual.
  IF NEW.requirement_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM hr.job_profile_requirements r
      JOIN hr.employees e ON e.job_profile_id = r.job_profile_id
      WHERE r.id = NEW.requirement_id
        AND e.id = NEW.employee_id
        AND e.tenant_id = app.current_tenant_id()
        AND e.user_id = app.current_user_id()
        AND e.deleted_at IS NULL
        AND r.deleted_at IS NULL
    ) INTO v_requirement;

    IF NOT COALESCE(v_requirement, false) THEN
      RAISE EXCEPTION 'document_not_requested: el requisito no corresponde a tu perfil de cargo'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  -- Flujo previo: solicitudes documentales manuales (hr.document_requests).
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

  UPDATE hr.document_requests
     SET status = 'fulfilled', updated_at = now()
   WHERE id = v_req_id;
  NEW.request_id := v_req_id;
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------------
-- Vincular automáticamente el colaborador cuando acepta la invitación
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.link_employee_membership()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE hr.employees e
     SET user_id = NEW.user_id,
         updated_at = now()
   WHERE e.id = (
     SELECT e2.id
     FROM hr.employees e2
     WHERE e2.tenant_id = NEW.tenant_id
       AND e2.user_id IS NULL
       AND e2.deleted_at IS NULL
       AND e2.email IS NOT NULL
       AND lower(e2.email::text) = lower(NEW.email::text)
     ORDER BY e2.created_at
     LIMIT 1
   );

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_link_employee_membership ON core.memberships;
CREATE TRIGGER trg_link_employee_membership
  AFTER INSERT OR UPDATE OF user_id, email ON core.memberships
  FOR EACH ROW EXECUTE FUNCTION app.link_employee_membership();

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para los PDF de los perfiles de cargo.
-- La carga y descarga se hace con URLs firmadas emitidas por el backend; no
-- se abren políticas de escritura directa para los usuarios.
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'job-profiles', 'job-profiles', false, 10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Grants explícitos para app_backend (las tablas nuevas no heredan grants
-- automáticos en todos los entornos).
-- ---------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE
  ON hr.job_profiles, hr.job_profile_requirements,
     hr.employee_requests, hr.notifications
  TO app_backend;

GRANT EXECUTE ON FUNCTION app.is_own_employee(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.employee_user_id(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.employee_coordinator_user(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.reviewer_user_ids(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.job_profile_employee_user_ids(uuid) TO app_backend;

COMMIT;
