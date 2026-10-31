-- ============================================================================
-- VAMOSTIO · Cierre de ciclo de solicitudes de documentos
-- ============================================================================
-- Mejora de la migración 20261025020000: al subir un documento solicitado, el
-- trigger consume la solicitud pendiente (la marca 'fulfilled') y vincula el
-- documento (employee_documents.request_id). El usuario normal solo puede subir
-- documentos con una solicitud 'pending'; una vez cumplida, no puede volver a
-- subir ese tipo sin una nueva solicitud.
-- ============================================================================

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
