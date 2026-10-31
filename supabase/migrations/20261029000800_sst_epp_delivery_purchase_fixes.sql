-- ============================================================================
-- VAMOSTIO · SST EPP · Ajustes de compras y entrega
-- ============================================================================
BEGIN;

ALTER TABLE sst.purchase_requests
  ADD COLUMN IF NOT EXISTS site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL;

ALTER TABLE sst.epp_deliveries
  ADD COLUMN IF NOT EXISTS emo_acknowledged boolean NOT NULL DEFAULT false;

COMMIT;
