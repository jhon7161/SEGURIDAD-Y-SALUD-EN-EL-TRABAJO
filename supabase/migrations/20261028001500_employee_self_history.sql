-- El colaborador puede consultar su propio historial contractual y de vida
-- laboral, sin acceso a los de otros colaboradores.

DROP POLICY IF EXISTS contracts_self_select ON hr.contracts;
CREATE POLICY contracts_self_select ON hr.contracts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM hr.employees e
       WHERE e.id = hr.contracts.employee_id
         AND e.user_id = app.current_user_id()
         AND e.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS employee_lifecycle_self_select ON hr.employee_lifecycle_events;
CREATE POLICY employee_lifecycle_self_select ON hr.employee_lifecycle_events
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM hr.employees e
       WHERE e.id = hr.employee_lifecycle_events.employee_id
         AND e.user_id = app.current_user_id()
         AND e.deleted_at IS NULL
    )
  );
