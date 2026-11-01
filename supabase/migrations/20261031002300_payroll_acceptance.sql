-- ============================================================================
-- Aceptación mensual de la liquidación por parte de nómina
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS nm.payroll_acceptances (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id   uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  month         date NOT NULL,
  accepted_by   uuid REFERENCES auth.users(id),
  accepted_at   timestamptz NOT NULL DEFAULT now(),
  totals        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id, month)
);

CREATE INDEX IF NOT EXISTS idx_payroll_acceptances_month
  ON nm.payroll_acceptances (tenant_id, month);

ALTER TABLE nm.payroll_acceptances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payroll_acceptances_select ON nm.payroll_acceptances;
CREATE POLICY payroll_acceptances_select ON nm.payroll_acceptances
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.shift.manage')
    )
  );

DROP POLICY IF EXISTS payroll_acceptances_write ON nm.payroll_acceptances;
CREATE POLICY payroll_acceptances_write ON nm.payroll_acceptances
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_acceptances_platform_all ON nm.payroll_acceptances;
CREATE POLICY payroll_acceptances_platform_all ON nm.payroll_acceptances
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON nm.payroll_acceptances
  TO app_backend;

-- El administrador de empresa administra la nómina y puede aceptar
-- liquidaciones. El rol nm_manager ya conserva este permiso.
DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id INTO v_admin_id
    FROM core.platform_admins
   WHERE status = 'active'
   LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    PERFORM set_config('app.current_user_id', v_admin_id::text, true);
    PERFORM set_config('app.current_tenant_id', '', true);

    INSERT INTO core.role_permissions (role_id, permission_code)
    SELECT r.id, 'nm.payroll.manage'
      FROM core.roles r
     WHERE r.tenant_id IS NULL
       AND r.code IN ('company_admin', 'th_manager')
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

COMMIT;
