-- ============================================================================
-- VAMOSTIO · Comités · Alertas para postulación y votación
-- Permite que los gestores SST inserten notificaciones de comités.
-- ============================================================================
BEGIN;

CREATE POLICY notifications_committee_insert ON hr.notifications
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('sst.manage')
  );

COMMIT;
