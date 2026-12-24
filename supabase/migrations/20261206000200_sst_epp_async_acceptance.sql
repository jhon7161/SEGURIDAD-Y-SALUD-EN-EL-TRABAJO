-- ============================================================================
-- Entrega de EPP con aceptación posterior desde el perfil del trabajador
-- ============================================================================

-- Nuevo estado: SST registra la entrega y el trabajador la acepta después.
ALTER TYPE sst.delivery_status ADD VALUE IF NOT EXISTS 'pendiente_aceptacion';

-- La aceptación desde el perfil usa un método propio.
ALTER TABLE sst.epp_deliveries
  DROP CONSTRAINT IF EXISTS epp_deliveries_worker_acceptance_method_check;
ALTER TABLE sst.epp_deliveries
  ADD CONSTRAINT epp_deliveries_worker_acceptance_method_check
  CHECK (
    worker_acceptance_method IS NULL
    OR worker_acceptance_method IN (
      'password', 'biometric', 'sst_assisted', 'profile'
    )
  );

-- El trabajador puede aceptar su propia entrega pendiente.
DROP POLICY IF EXISTS epp_deliveries_self_accept ON sst.epp_deliveries;
CREATE POLICY epp_deliveries_self_accept ON sst.epp_deliveries
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND status::text = 'pendiente_aceptacion'
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND status::text = 'completada'
    AND app.tenant_write_allowed(tenant_id)
  );

-- El comprobante se genera cuando el trabajador acepta desde su perfil.
DROP POLICY IF EXISTS epp_receipts_self_insert ON sst.epp_receipts;
CREATE POLICY epp_receipts_self_insert ON sst.epp_receipts
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.current_employee_id() IS NOT NULL
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1
        FROM sst.epp_deliveries d
       WHERE d.id = sst.epp_receipts.delivery_id
         AND d.tenant_id = sst.epp_receipts.tenant_id
         AND d.employee_id = app.current_employee_id()
         AND d.status::text = 'completada'
    )
  );
