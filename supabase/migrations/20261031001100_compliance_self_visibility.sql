-- ============================================================================
-- Autoservicio de documentos: el colaborador solo ve y actualiza los suyos
-- ============================================================================
BEGIN;

DROP POLICY IF EXISTS document_compliance_member_select ON hr.document_compliance;
CREATE POLICY document_compliance_member_select ON hr.document_compliance
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS document_compliance_member_update ON hr.document_compliance;
CREATE POLICY document_compliance_member_update ON hr.document_compliance
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('document.create')
      OR employee_id = app.current_employee_id()
    )
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('document.create')
      OR employee_id = app.current_employee_id()
    )
    AND app.tenant_write_allowed(tenant_id)
  );

COMMIT;
