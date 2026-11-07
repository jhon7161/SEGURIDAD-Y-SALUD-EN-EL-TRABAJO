-- ============================================================================
-- Matrices SST flexibles: columnas y filas configurables por empresa
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.custom_matrices (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  name          text NOT NULL CHECK (char_length(trim(name)) BETWEEN 3 AND 160),
  description   text,
  source_key    text,
  source_label  text,
  columns       jsonb NOT NULL DEFAULT '[]'::jsonb
                CHECK (jsonb_typeof(columns) = 'array'),
  rows          jsonb NOT NULL DEFAULT '[]'::jsonb
                CHECK (jsonb_typeof(rows) = 'array'),
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

COMMENT ON TABLE sst.custom_matrices IS
  'Matrices SST armadas por la empresa con columnas, filas y tipos de dato configurables.';

CREATE INDEX IF NOT EXISTS idx_custom_matrices_tenant
  ON sst.custom_matrices (tenant_id, updated_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE sst.custom_matrices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custom_matrices_select ON sst.custom_matrices;
CREATE POLICY custom_matrices_select ON sst.custom_matrices
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS custom_matrices_write ON sst.custom_matrices;
CREATE POLICY custom_matrices_write ON sst.custom_matrices
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.custom_matrices TO app_backend;

DROP TRIGGER IF EXISTS trg_custom_matrices_touch ON sst.custom_matrices;
CREATE TRIGGER trg_custom_matrices_touch
  BEFORE UPDATE ON sst.custom_matrices
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_custom_matrices_audit ON sst.custom_matrices;
CREATE TRIGGER trg_custom_matrices_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.custom_matrices
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
