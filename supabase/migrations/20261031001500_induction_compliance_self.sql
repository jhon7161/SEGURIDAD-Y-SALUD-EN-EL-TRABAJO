-- El certificado de inducción actualiza el documento de cumplimiento del
-- propio colaborador, sin darle permiso para crear otros documentos.
BEGIN;
DROP POLICY IF EXISTS document_compliance_employee_induction_insert
  ON hr.document_compliance;
CREATE POLICY document_compliance_employee_induction_insert
  ON hr.document_compliance
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND document_type::text = 'induction'
    AND app.tenant_write_allowed(tenant_id)
  );
COMMIT;
