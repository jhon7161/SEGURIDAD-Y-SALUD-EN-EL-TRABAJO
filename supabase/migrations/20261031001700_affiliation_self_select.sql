-- El colaborador puede consultar solo sus propias afiliaciones.
BEGIN;
DROP POLICY IF EXISTS affiliations_member_select ON hr.social_security_affiliations;
CREATE POLICY affiliations_member_select ON hr.social_security_affiliations
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR employee_id = app.current_employee_id()
    )
  );
COMMIT;
