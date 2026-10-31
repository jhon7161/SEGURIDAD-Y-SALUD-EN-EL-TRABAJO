-- ============================================================================
-- VAMOSTIO · Comités · Evidencia de votación
-- Acta de escrutinio y huella de integridad del registro de votos.
-- ============================================================================
BEGIN;

ALTER TYPE sst.committee_act_type ADD VALUE IF NOT EXISTS 'votacion';

ALTER TABLE sst.committee_acts
  ADD COLUMN IF NOT EXISTS integrity_hash text;

COMMENT ON COLUMN sst.committee_acts.integrity_hash IS
  'Huella SHA-256 del registro de votos al momento del escrutinio.';

COMMIT;
