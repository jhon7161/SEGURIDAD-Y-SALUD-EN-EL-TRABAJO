ALTER TABLE hr.document_compliance
  ADD COLUMN IF NOT EXISTS source_type text,
  ADD COLUMN IF NOT EXISTS source_id uuid;

CREATE INDEX IF NOT EXISTS idx_document_compliance_source
  ON hr.document_compliance(source_type, source_id)
  WHERE source_id IS NOT NULL AND deleted_at IS NULL;
