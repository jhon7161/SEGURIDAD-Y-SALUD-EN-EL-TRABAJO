-- ============================================================================
-- Lectura de turnos y novedades para el rol de nómina
-- ============================================================================
BEGIN;

DROP POLICY IF EXISTS shift_assignments_member_select ON nm.shift_assignments;
CREATE POLICY shift_assignments_member_select ON nm.shift_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.shift.manage')
      OR app.has_permission('nm.payroll.manage')
    )
  );

DROP POLICY IF EXISTS shift_settings_member_select ON nm.shift_settings;
CREATE POLICY shift_settings_member_select ON nm.shift_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.shift.manage')
      OR app.has_permission('nm.payroll.manage')
    )
  );

DROP POLICY IF EXISTS shift_templates_member_select ON nm.shift_templates;
CREATE POLICY shift_templates_member_select ON nm.shift_templates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.shift.manage')
      OR app.has_permission('nm.payroll.manage')
    )
  );

DROP POLICY IF EXISTS shift_groups_member_select ON nm.shift_groups;
CREATE POLICY shift_groups_member_select ON nm.shift_groups
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.shift.manage')
      OR app.has_permission('nm.payroll.manage')
    )
  );

DROP POLICY IF EXISTS shift_group_members_member_select ON nm.shift_group_members;
CREATE POLICY shift_group_members_member_select ON nm.shift_group_members
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.shift.manage')
      OR app.has_permission('nm.payroll.manage')
    )
  );

DROP POLICY IF EXISTS employee_requests_payroll_select ON hr.employee_requests;
CREATE POLICY employee_requests_payroll_select ON hr.employee_requests
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

COMMIT;
