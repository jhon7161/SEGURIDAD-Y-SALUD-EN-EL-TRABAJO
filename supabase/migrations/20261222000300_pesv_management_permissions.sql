-- ============================================================================
-- VAMOSTIO · Permisos RLS para el PESV sobre sst.management_records
-- `sst.manage` conserva el control total; `pesv.manage` solo administra el
-- registro condicional del PESV (record_type='otro' + metadata PESV).
-- ============================================================================
BEGIN;

DROP POLICY IF EXISTS management_records_read ON sst.management_records;
CREATE POLICY management_records_read ON sst.management_records
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR (
        app.has_permission('pesv.manage')
        AND record_type = 'otro'
        AND metadata->>'conditional_requirement' = 'pesv'
      )
    )
  );

DROP POLICY IF EXISTS management_records_write ON sst.management_records;
CREATE POLICY management_records_write ON sst.management_records
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('sst.manage')
      OR (
        app.has_permission('pesv.manage')
        AND record_type = 'otro'
        AND metadata->>'conditional_requirement' = 'pesv'
      )
    )
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('sst.manage')
      OR (
        app.has_permission('pesv.manage')
        AND record_type = 'otro'
        AND metadata->>'conditional_requirement' = 'pesv'
      )
    )
  );

COMMIT;
