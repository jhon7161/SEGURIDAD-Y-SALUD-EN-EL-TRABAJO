-- El alta de colaborador usa employee.create; permite registrar su evento
-- inicial de ingreso en el historial de ciclo de vida.

DROP POLICY IF EXISTS employee_lifecycle_insert ON hr.employee_lifecycle_events;
CREATE POLICY employee_lifecycle_insert ON hr.employee_lifecycle_events
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.create')
      OR app.has_permission('employee.update')
      OR app.has_permission('hiring.manage')
      OR app.has_permission('employee.terminate')
    )
    AND app.tenant_write_allowed(tenant_id)
  );
