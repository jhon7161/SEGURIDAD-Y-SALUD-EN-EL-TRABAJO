-- ============================================================================
-- VAMOSTIO — Líneas y contactos de emergencia
-- Permite tener a mano ARL, EPS, bomberos, policía, ambulancia y contactos
-- internos por sede, sin depender del documento del plan de emergencias.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.emergency_contacts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id       uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  name          text NOT NULL,
  contact_type  text NOT NULL DEFAULT 'otro'
                CHECK (contact_type IN (
                  'arl', 'eps', 'bomberos', 'policia', 'ambulancia',
                  'defensa_civil', 'interno', 'otro'
                )),
  phone         text NOT NULL,
  available_24h boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 0,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE INDEX IF NOT EXISTS idx_emergency_contacts_tenant
  ON sst.emergency_contacts (tenant_id, sort_order)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_emergency_contacts_site
  ON sst.emergency_contacts (site_id)
  WHERE deleted_at IS NULL;

ALTER TABLE sst.emergency_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS emergency_contacts_read ON sst.emergency_contacts;
CREATE POLICY emergency_contacts_read ON sst.emergency_contacts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS emergency_contacts_write ON sst.emergency_contacts;
CREATE POLICY emergency_contacts_write ON sst.emergency_contacts
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.emergency_contacts TO app_backend;

DROP TRIGGER IF EXISTS trg_emergency_contacts_touch ON sst.emergency_contacts;
CREATE TRIGGER trg_emergency_contacts_touch
  BEFORE UPDATE ON sst.emergency_contacts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

COMMIT;
