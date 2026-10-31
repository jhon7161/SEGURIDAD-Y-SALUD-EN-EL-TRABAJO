-- ============================================================================
-- VAMOSTIO · Detalle de etapas del proceso de selección
-- ============================================================================
BEGIN;

ALTER TABLE hr.selection_stages
  ADD COLUMN IF NOT EXISTS stage_type text,
  ADD COLUMN IF NOT EXISTS score numeric(5,2)
    CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS evidence_path text,
  ADD COLUMN IF NOT EXISTS evidence_name text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE hr.selection_stages
   SET stage_type = CASE
     WHEN lower(stage_name) LIKE '%filtro%' OR lower(stage_name) = 'screening' THEN 'screening'
     WHEN lower(stage_name) LIKE '%entrevista%' OR lower(stage_name) = 'interview' THEN 'interview'
     WHEN lower(stage_name) LIKE '%prueba%' OR lower(stage_name) = 'tests' THEN 'tests'
     WHEN lower(stage_name) LIKE '%referencia%' OR lower(stage_name) = 'references' THEN 'references'
     WHEN lower(stage_name) LIKE '%propuesta%' OR lower(stage_name) LIKE '%oferta%' THEN 'offer'
     WHEN lower(stage_name) = 'selected' THEN 'selected'
     ELSE 'other'
   END
 WHERE stage_type IS NULL;

ALTER TABLE hr.selection_stages
  ALTER COLUMN stage_type SET DEFAULT 'other';

ALTER TABLE hr.selection_stages
  DROP CONSTRAINT IF EXISTS selection_stages_stage_type_check;
ALTER TABLE hr.selection_stages
  ADD CONSTRAINT selection_stages_stage_type_check
  CHECK (stage_type IN (
    'screening', 'interview', 'tests', 'references', 'offer', 'selected', 'other'
  ));

CREATE INDEX IF NOT EXISTS idx_selection_stages_type
  ON hr.selection_stages (tenant_id, application_id, stage_type);

COMMIT;
