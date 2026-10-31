-- ---------------------------------------------------------------------------
-- Revisión de novedades por el coordinador asignado
--
-- Un colaborador puede ser coordinador de otro sin tener un rol global de
-- revisión (por ejemplo, solo el rol "employee"). El coordinador debe recibir
-- la alerta y poder aprobar o rechazar las novedades de sus reportes directos.
--
-- Se agrega:
--   * app.is_employee_coordinator(employee_id)
--   * app.can_review_employee_requests()
--   * política para que el coordinador vea la ficha de sus reportes directos
--   * políticas de revisión de novedades para el coordinador
--   * permiso de inserción de notificaciones para coordinadores
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.is_employee_coordinator(p_employee_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hr.employees e
    JOIN hr.employees c ON c.id = e.coordinator_employee_id
    WHERE e.id = p_employee_id
      AND e.tenant_id = app.current_tenant_id()
      AND e.deleted_at IS NULL
      AND c.deleted_at IS NULL
      AND c.user_id = app.current_user_id()
  );
$$;

CREATE OR REPLACE FUNCTION app.can_review_employee_requests()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.has_permission('employee_request.review')
    OR EXISTS (
      SELECT 1
      FROM hr.employees e
      JOIN hr.employees c ON c.id = e.coordinator_employee_id
      WHERE e.tenant_id = app.current_tenant_id()
        AND e.deleted_at IS NULL
        AND c.deleted_at IS NULL
        AND c.user_id = app.current_user_id()
    );
$$;

GRANT EXECUTE ON FUNCTION app.is_employee_coordinator(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.can_review_employee_requests() TO app_backend;

-- Acelera la búsqueda de reportes directos al abrir la bandeja.
CREATE INDEX IF NOT EXISTS idx_employees_coordinator
  ON hr.employees (tenant_id, coordinator_employee_id)
  WHERE coordinator_employee_id IS NOT NULL AND deleted_at IS NULL;

-- El coordinador necesita ver la ficha básica de sus reportes directos para
-- mostrar su nombre y documento en la bandeja de novedades.
DROP POLICY IF EXISTS employees_coordinator_select ON hr.employees;
CREATE POLICY employees_coordinator_select ON hr.employees
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.is_employee_coordinator(id)
  );

-- Revisores globales: alcance por sede/empresa. Coordinadores: solo sus
-- reportes directos, sin importar el rol global que tengan.
DROP POLICY IF EXISTS employee_requests_reviewer_select ON hr.employee_requests;
CREATE POLICY employee_requests_reviewer_select ON hr.employee_requests
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (
      (
        app.has_permission('employee_request.review')
        AND (
          app.has_tenant_wide_access()
          OR app.is_site_accessible(site_id)
        )
      )
      OR app.is_employee_coordinator(employee_id)
    )
  );

DROP POLICY IF EXISTS employee_requests_reviewer_update ON hr.employee_requests;
CREATE POLICY employee_requests_reviewer_update ON hr.employee_requests
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (
        app.has_permission('employee_request.review')
        AND (
          app.has_tenant_wide_access()
          OR app.is_site_accessible(site_id)
        )
      )
      OR app.is_employee_coordinator(employee_id)
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (
        app.has_permission('employee_request.review')
        AND (
          app.has_tenant_wide_access()
          OR app.is_site_accessible(site_id)
        )
      )
      OR app.is_employee_coordinator(employee_id)
    )
    AND status IN ('approved', 'rejected', 'canceled')
    AND reviewed_by = app.current_user_id()
  );

-- La notificación de respuesta la inserta quien revisa. Un coordinador sin
-- permiso global también debe poder hacerlo.
DROP POLICY IF EXISTS notifications_member_insert ON hr.notifications;
CREATE POLICY notifications_member_insert ON hr.notifications
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee_request.create')
      OR app.can_review_employee_requests()
      OR app.has_permission('job_profile.manage')
      OR app.has_permission('employee.update')
    )
  );

COMMENT ON FUNCTION app.is_employee_coordinator(uuid) IS
  'Indica si el usuario actual es el coordinador directo del colaborador.';
COMMENT ON FUNCTION app.can_review_employee_requests() IS
  'Indica si el usuario puede revisar novedades: por permiso global o por ser coordinador.';
