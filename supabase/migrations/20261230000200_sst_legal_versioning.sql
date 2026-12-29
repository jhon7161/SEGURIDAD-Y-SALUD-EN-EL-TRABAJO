-- ============================================================================
-- Versionado histórico del motor normativo y snapshot legal por ciclo.
-- Las tablas actuales siguen siendo la proyección vigente; cada cambio queda
-- registrado como versión inmutable y cada cierre anual conserva su foto legal.
-- ============================================================================
BEGIN;

ALTER TABLE sst.legal_norms
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE sst.legal_requirements
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE sst.tenant_legal_overrides
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS sst.legal_norm_versions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid REFERENCES core.tenants(id) ON DELETE CASCADE,
  norm_id    uuid NOT NULL REFERENCES sst.legal_norms(id) ON DELETE CASCADE,
  norm_key   text NOT NULL,
  version    integer NOT NULL CHECK (version >= 1),
  snapshot   jsonb NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (norm_id, version)
);
CREATE INDEX IF NOT EXISTS idx_legal_norm_versions_key
  ON sst.legal_norm_versions (norm_key, version DESC);

CREATE TABLE IF NOT EXISTS sst.legal_requirement_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid REFERENCES core.tenants(id) ON DELETE CASCADE,
  requirement_id  uuid NOT NULL REFERENCES sst.legal_requirements(id) ON DELETE CASCADE,
  norm_id         uuid NOT NULL REFERENCES sst.legal_norms(id) ON DELETE CASCADE,
  requirement_key text NOT NULL,
  version         integer NOT NULL CHECK (version >= 1),
  snapshot        jsonb NOT NULL,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (requirement_id, version)
);
CREATE INDEX IF NOT EXISTS idx_legal_requirement_versions_key
  ON sst.legal_requirement_versions (requirement_key, version DESC);

CREATE TABLE IF NOT EXISTS sst.tenant_legal_override_history (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('norm', 'requirement')),
  target_key  text NOT NULL,
  applies     boolean NOT NULL,
  reason      text NOT NULL DEFAULT '',
  action      text NOT NULL CHECK (action IN ('set', 'removed')),
  version     integer NOT NULL DEFAULT 1,
  changed_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_override_history
  ON sst.tenant_legal_override_history (tenant_id, changed_at DESC);

CREATE TABLE IF NOT EXISTS sst.cycle_legal_snapshots (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  cycle_id     uuid NOT NULL REFERENCES sst.cycles(id) ON DELETE CASCADE,
  year         integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  captured_at  timestamptz NOT NULL DEFAULT now(),
  context      jsonb NOT NULL DEFAULT '{}'::jsonb,
  norms        jsonb NOT NULL DEFAULT '[]'::jsonb,
  requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  alerts       jsonb NOT NULL DEFAULT '[]'::jsonb,
  overrides    jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (cycle_id)
);
CREATE INDEX IF NOT EXISTS idx_cycle_legal_snapshots_tenant_year
  ON sst.cycle_legal_snapshots (tenant_id, year);

ALTER TABLE sst.legal_norm_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.legal_requirement_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.tenant_legal_override_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.cycle_legal_snapshots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON sst.legal_norm_versions, sst.legal_requirement_versions,
  sst.tenant_legal_override_history, sst.cycle_legal_snapshots
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.legal_norm_versions,
  sst.legal_requirement_versions, sst.tenant_legal_override_history,
  sst.cycle_legal_snapshots TO app_backend;

DROP POLICY IF EXISTS legal_norm_versions_read ON sst.legal_norm_versions;
CREATE POLICY legal_norm_versions_read ON sst.legal_norm_versions
  FOR SELECT USING (
    (tenant_id IS NULL OR tenant_id = app.current_tenant_id())
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS legal_norm_versions_write ON sst.legal_norm_versions;
CREATE POLICY legal_norm_versions_write ON sst.legal_norm_versions
  FOR ALL USING (
    tenant_id IS NOT NULL AND tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id IS NOT NULL AND tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS legal_requirement_versions_read ON sst.legal_requirement_versions;
CREATE POLICY legal_requirement_versions_read ON sst.legal_requirement_versions
  FOR SELECT USING (
    (tenant_id IS NULL OR tenant_id = app.current_tenant_id())
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS legal_requirement_versions_write ON sst.legal_requirement_versions;
CREATE POLICY legal_requirement_versions_write ON sst.legal_requirement_versions
  FOR ALL USING (
    tenant_id IS NOT NULL AND tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id IS NOT NULL AND tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS tenant_legal_override_history_read ON sst.tenant_legal_override_history;
CREATE POLICY tenant_legal_override_history_read ON sst.tenant_legal_override_history
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS tenant_legal_override_history_write ON sst.tenant_legal_override_history;
CREATE POLICY tenant_legal_override_history_write ON sst.tenant_legal_override_history
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS cycle_legal_snapshots_read ON sst.cycle_legal_snapshots;
CREATE POLICY cycle_legal_snapshots_read ON sst.cycle_legal_snapshots
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS cycle_legal_snapshots_write ON sst.cycle_legal_snapshots;
CREATE POLICY cycle_legal_snapshots_write ON sst.cycle_legal_snapshots
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
  );

-- Backfill: cada fila actual queda como versión 1 de su identidad.
INSERT INTO sst.legal_norm_versions (
  tenant_id, norm_id, norm_key, version, snapshot, created_by
)
SELECT n.tenant_id, n.id, n.norm_key, n.version,
       jsonb_build_object(
         'id', n.id, 'tenant_id', n.tenant_id, 'norm_key', n.norm_key,
         'name', n.name, 'year', n.year, 'category', n.category,
         'status', n.status, 'base', n.base, 'official_url', n.official_url,
         'source_label', n.source_label, 'note', n.note, 'tags', n.tags,
         'applies_rule', n.applies_rule, 'reviewed_at', n.reviewed_at,
         'sort_order', n.sort_order, 'is_active', n.is_active
       ),
       n.updated_by
  FROM sst.legal_norms n
 WHERE n.deleted_at IS NULL
ON CONFLICT (norm_id, version) DO NOTHING;

INSERT INTO sst.legal_requirement_versions (
  tenant_id, requirement_id, norm_id, requirement_key, version, snapshot, created_by
)
SELECT r.tenant_id, r.id, r.norm_id, r.requirement_key, r.version,
       jsonb_build_object(
         'id', r.id, 'tenant_id', r.tenant_id, 'norm_id', r.norm_id,
         'norm_key', r.norm_key, 'requirement_key', r.requirement_key,
         'article', r.article, 'requirement', r.requirement,
         'applies_to', r.applies_to, 'responsible', r.responsible,
         'evidence', r.evidence, 'standard_codes', r.standard_codes,
         'applies_rule', r.applies_rule, 'sort_order', r.sort_order,
         'is_active', r.is_active
       ),
       r.updated_by
  FROM sst.legal_requirements r
 WHERE r.deleted_at IS NULL
ON CONFLICT (requirement_id, version) DO NOTHING;

-- Backfill de snapshot para ciclos ya cerrados (foto al momento de migrar).
INSERT INTO sst.cycle_legal_snapshots (
  tenant_id, cycle_id, year, context, norms, requirements, alerts, overrides
)
SELECT
  c.tenant_id,
  c.id,
  c.year,
  '{}'::jsonb,
  coalesce((
    SELECT jsonb_agg(to_jsonb(x) - 'priority' - 'updated_at' ORDER BY x.norm_key)
      FROM (
        SELECT DISTINCT ON (norm_key)
               n.id, n.tenant_id, n.norm_key, n.name, n.year, n.category,
               n.status, n.base, n.official_url, n.source_label, n.note,
               n.tags, n.applies_rule, n.reviewed_at::text AS reviewed_at,
               n.sort_order, n.is_active,
               CASE WHEN n.tenant_id IS NOT NULL THEN 0 ELSE 1 END AS priority,
               n.updated_at
          FROM sst.legal_norms n
         WHERE n.deleted_at IS NULL
           AND (n.tenant_id = c.tenant_id OR n.tenant_id IS NULL)
         ORDER BY n.norm_key, priority, n.updated_at DESC
      ) x
  ), '[]'::jsonb),
  coalesce((
    SELECT jsonb_agg(to_jsonb(x) - 'priority' - 'updated_at' ORDER BY x.norm_key, x.sort_order)
      FROM (
        SELECT DISTINCT ON (requirement_key)
               r.id, r.tenant_id, r.norm_id, r.norm_key, r.requirement_key,
               r.article, r.requirement, r.applies_to, r.responsible,
               r.evidence, r.standard_codes, r.applies_rule, r.sort_order,
               r.is_active,
               CASE WHEN r.tenant_id IS NOT NULL THEN 0 ELSE 1 END AS priority,
               r.updated_at
          FROM sst.legal_requirements r
         WHERE r.deleted_at IS NULL
           AND (r.tenant_id = c.tenant_id OR r.tenant_id IS NULL)
         ORDER BY r.requirement_key, priority, r.updated_at DESC
      ) x
  ), '[]'::jsonb),
  coalesce((
    SELECT jsonb_agg(to_jsonb(x) - 'priority' - 'updated_at' ORDER BY x.alert_key)
      FROM (
        SELECT DISTINCT ON (alert_key)
               a.id, a.tenant_id, a.alert_key, a.norm_key, a.norm_name,
               a.published_date::text AS published_date, a.severity, a.title,
               a.summary, a.source_url, a.action, a.is_active,
               CASE WHEN a.tenant_id IS NOT NULL THEN 0 ELSE 1 END AS priority,
               a.updated_at
          FROM sst.legal_alerts a
         WHERE a.deleted_at IS NULL
           AND (a.tenant_id = c.tenant_id OR a.tenant_id IS NULL)
         ORDER BY a.alert_key, priority, a.updated_at DESC
      ) x
  ), '[]'::jsonb),
  coalesce((
    SELECT jsonb_agg(to_jsonb(o))
      FROM sst.tenant_legal_overrides o
     WHERE o.tenant_id = c.tenant_id
  ), '[]'::jsonb)
  FROM sst.cycles c
 WHERE c.status = 'closed'
ON CONFLICT (cycle_id) DO NOTHING;

COMMIT;
