-- ============================================================================
-- VAMOSTIO · Ecosistema SG-SST por año
-- - Ciclo anual (sst.cycles): diseño, publicación y cierre por vigencia.
-- - Evidencias con vigencia y retención (sst.standard_evidence).
-- - RLS por empresa y permisos sst.read / sst.manage.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Ciclo anual del SG-SST
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.cycles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year         integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  status       text NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft', 'active', 'closing', 'closed')),
  standard_set text NOT NULL DEFAULT 'large_60'
               CHECK (standard_set IN ('small_7', 'medium_21', 'large_60')),
  risk_level   text NOT NULL DEFAULT 'III'
               CHECK (risk_level IN ('I', 'II', 'III', 'IV', 'V')),
  worker_count integer NOT NULL DEFAULT 0 CHECK (worker_count >= 0),
  design       jsonb NOT NULL DEFAULT '{}'::jsonb,
  closure      jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at timestamptz,
  closed_at    timestamptz,
  closed_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);

CREATE INDEX IF NOT EXISTS idx_sst_cycles_tenant_year
  ON sst.cycles (tenant_id, year);

ALTER TABLE sst.cycles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sst_cycles_select ON sst.cycles;
CREATE POLICY sst_cycles_select ON sst.cycles
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS sst_cycles_write ON sst.cycles;
CREATE POLICY sst_cycles_write ON sst.cycles
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.cycles TO app_backend;

DROP TRIGGER IF EXISTS trg_sst_cycles_touch ON sst.cycles;
CREATE TRIGGER trg_sst_cycles_touch
  BEFORE UPDATE ON sst.cycles
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sst_cycles_audit ON sst.cycles;
CREATE TRIGGER trg_sst_cycles_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.cycles
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMENT ON TABLE sst.cycles IS
  'Ciclo anual del SG-SST: diseño del sistema, plan, capacitación, cierre y continuidad.';

-- ---------------------------------------------------------------------------
-- 2. Evidencias con vigencia, año y retención documental
-- ---------------------------------------------------------------------------
ALTER TABLE sst.standard_evidence
  ADD COLUMN IF NOT EXISTS expires_at date,
  ADD COLUMN IF NOT EXISTS year integer CHECK (year IS NULL OR year BETWEEN 2020 AND 2100),
  ADD COLUMN IF NOT EXISTS retention_until date,
  ADD COLUMN IF NOT EXISTS related_standard_codes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS source_type text,
  ADD COLUMN IF NOT EXISTS source_id uuid;

UPDATE sst.standard_evidence
   SET year = EXTRACT(YEAR FROM COALESCE(signed_date, created_at::date))::integer
 WHERE year IS NULL;

UPDATE sst.standard_evidence
   SET retention_until = (COALESCE(signed_date, created_at::date) + interval '20 years')::date
 WHERE retention_until IS NULL;

CREATE INDEX IF NOT EXISTS idx_standard_evidence_tenant_year
  ON sst.standard_evidence (tenant_id, year)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_standard_evidence_tenant_expiry
  ON sst.standard_evidence (tenant_id, expires_at)
  WHERE deleted_at IS NULL;

COMMIT;
