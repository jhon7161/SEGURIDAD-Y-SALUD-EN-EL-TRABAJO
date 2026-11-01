-- Los certificados de inducción también son visibles para TH en el perfil.
BEGIN;
DROP POLICY IF EXISTS induction_certificates_select ON hr.induction_certificates;
CREATE POLICY induction_certificates_select ON hr.induction_certificates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.manage')
      OR app.has_permission('employee.read')
      OR employee_id = app.current_employee_id()
    )
  );
COMMIT;
