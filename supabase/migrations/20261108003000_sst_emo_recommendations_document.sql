-- ============================================================================
-- PDF de recomendaciones y restricciones generado por el área de SST
-- ============================================================================
BEGIN;

ALTER TABLE sst.occupational_exams
  ADD COLUMN IF NOT EXISTS recommendations_document_path text;

COMMENT ON COLUMN sst.occupational_exams.recommendations_document_path IS
  'PDF firmado por SST con las recomendaciones y restricciones del examen ocupacional.';

COMMIT;
