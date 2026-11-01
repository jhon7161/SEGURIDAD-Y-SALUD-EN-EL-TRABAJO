-- Permite que el backend registre el certificado del propio colaborador
-- durante la presentación de la prueba de inducción.
BEGIN;
DROP POLICY IF EXISTS induction_certificates_employee_insert ON hr.induction_certificates;
CREATE POLICY induction_certificates_employee_insert
  ON hr.induction_certificates
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS induction_certificates_employee_update ON hr.induction_certificates;
CREATE POLICY induction_certificates_employee_update
  ON hr.induction_certificates
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
  );
COMMIT;
