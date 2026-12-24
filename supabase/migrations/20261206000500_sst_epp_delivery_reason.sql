-- ============================================================================
-- Motivo de la entrega de EPP
-- ============================================================================

ALTER TABLE sst.epp_deliveries
  ADD COLUMN IF NOT EXISTS delivery_reason text;

ALTER TABLE sst.epp_deliveries
  DROP CONSTRAINT IF EXISTS epp_deliveries_delivery_reason_check;

ALTER TABLE sst.epp_deliveries
  ADD CONSTRAINT epp_deliveries_delivery_reason_check
  CHECK (
    delivery_reason IS NULL
    OR delivery_reason IN (
      'ingreso',
      'dotacion',
      'reposicion',
      'cambio',
      'vencimiento',
      'otro'
    )
  );

COMMENT ON COLUMN sst.epp_deliveries.delivery_reason IS
  'Motivo de la entrega: ingreso, dotación, reposición, cambio, vencimiento u otro.';
