-- Requisición vinculada a área, cantidad de personas y tipo de necesidad.

DO $$ BEGIN
  CREATE TYPE app.need_type AS ENUM ('vacante','reemplazo','ampliacion','cargo_nuevo');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE hr.job_requisitions
  ADD COLUMN IF NOT EXISTS area_id uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS positions_requested integer NOT NULL DEFAULT 1 CHECK (positions_requested > 0),
  ADD COLUMN IF NOT EXISTS need_type app.need_type NOT NULL DEFAULT 'vacante',
  ADD COLUMN IF NOT EXISTS requested_date date;

CREATE INDEX IF NOT EXISTS idx_job_requisitions_area
  ON hr.job_requisitions(area_id) WHERE deleted_at IS NULL;
