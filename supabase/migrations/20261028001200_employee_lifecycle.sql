-- Ciclo de vida del colaborador: ingreso, egreso, reingreso y cambios.
-- Permite conservar la misma cuenta de usuario y el historial contractual.

CREATE TABLE IF NOT EXISTS hr.employee_lifecycle_events (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id        uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  event_type         text NOT NULL CHECK (event_type IN ('hire','termination','rehire','position_change')),
  event_date         date NOT NULL,
  contract_id        uuid REFERENCES hr.contracts(id) ON DELETE SET NULL,
  site_id            uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id            uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  position_id        uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  job_profile_id     uuid REFERENCES hr.job_profiles(id) ON DELETE SET NULL,
  base_salary_cop    numeric(14,2) CHECK (base_salary_cop IS NULL OR base_salary_cop >= 0),
  reason             text,
  notes              text,
  created_by         uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_lifecycle_employee
  ON hr.employee_lifecycle_events(tenant_id, employee_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_employee_lifecycle_type
  ON hr.employee_lifecycle_events(tenant_id, event_type, event_date DESC);

ALTER TABLE hr.employee_lifecycle_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employee_lifecycle_select ON hr.employee_lifecycle_events;
CREATE POLICY employee_lifecycle_select ON hr.employee_lifecycle_events
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.read')
  );

DROP POLICY IF EXISTS employee_lifecycle_insert ON hr.employee_lifecycle_events;
CREATE POLICY employee_lifecycle_insert ON hr.employee_lifecycle_events
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('hiring.manage')
      OR app.has_permission('employee.terminate')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS employee_lifecycle_platform ON hr.employee_lifecycle_events;
CREATE POLICY employee_lifecycle_platform ON hr.employee_lifecycle_events
  FOR ALL USING (app.is_platform_admin());

-- Evento inicial para colaboradores existentes.
INSERT INTO hr.employee_lifecycle_events
  (tenant_id, employee_id, event_type, event_date, contract_id,
   site_id, area_id, position_id, job_profile_id, base_salary_cop, created_by)
SELECT e.tenant_id, e.id, 'hire',
       COALESCE(e.hire_date, e.created_at::date),
       c.id, e.site_id, e.area_id, e.position_id, e.job_profile_id,
       c.base_salary_cop, e.created_by
  FROM hr.employees e
  LEFT JOIN LATERAL (
    SELECT id, base_salary_cop
      FROM hr.contracts
     WHERE employee_id = e.id
       AND tenant_id = e.tenant_id
       AND deleted_at IS NULL
     ORDER BY start_date
     LIMIT 1
  ) c ON true
 WHERE e.deleted_at IS NULL
   AND NOT EXISTS (
     SELECT 1 FROM hr.employee_lifecycle_events ev
      WHERE ev.employee_id = e.id
        AND ev.event_type = 'hire'
   );

-- Activa o desactiva la membresía del mismo usuario sin exigir
-- membership.update al área de Talento Humano.
CREATE OR REPLACE FUNCTION app.set_employee_membership_status(
  p_tenant_id   uuid,
  p_employee_id uuid,
  p_status      text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF p_status NOT IN ('active', 'inactive') THEN
    RAISE EXCEPTION 'Estado de membresía no permitido' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    app.has_permission('employee.update')
    OR app.has_permission('hiring.manage')
    OR app.has_permission('employee.terminate')
  ) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT e.user_id
    INTO v_user_id
    FROM hr.employees e
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL;

  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE core.memberships
     SET status = p_status::app.membership_status,
         updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND user_id = v_user_id
     AND deleted_at IS NULL
     AND status <> 'revoked';

  RETURN FOUND;
END $$;

GRANT EXECUTE ON FUNCTION app.set_employee_membership_status(uuid, uuid, text)
  TO app_backend;
