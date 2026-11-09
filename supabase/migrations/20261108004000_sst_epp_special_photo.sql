-- ============================================================================
-- Foto y programación de control para EPP especiales
-- ============================================================================
BEGIN;

ALTER TABLE sst.epp_special_items
  ADD COLUMN IF NOT EXISTS photo_path text;

COMMENT ON COLUMN sst.epp_special_items.photo_path IS
  'Ruta de la foto del EPP especial en el almacenamiento de evidencias.';

COMMIT;
