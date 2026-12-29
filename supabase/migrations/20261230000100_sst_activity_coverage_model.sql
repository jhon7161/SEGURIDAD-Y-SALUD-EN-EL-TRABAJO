-- ============================================================================
-- Modelo relacional de actividades, programación, ejecuciones y cobertura
-- por estándar. Migración expansiva: las estructuras JSON existentes se
-- mantienen como compatibilidad y se sincronizan con estas tablas.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Actividades y relaciones de origen
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.activities (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  cycle_id     uuid NOT NULL REFERENCES sst.cycles(id) ON DELETE CASCADE,
  year         integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  kind         text NOT NULL CHECK (kind IN ('plan', 'training')),
  legacy_id    text NOT NULL,
  title        text NOT NULL,
  description  text,
  status       text NOT NULL DEFAULT 'planned'
               CHECK (status IN ('planned', 'executed', 'cancelled')),
  source_module text,
  source_id    text,
  site_id      uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id      uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  target_population text,
  responsible  text,
  standards    text[] NOT NULL DEFAULT '{}',
  progress     integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  evidence_path text,
  evidence_name text,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  UNIQUE (tenant_id, cycle_id, kind, legacy_id)
);

CREATE INDEX IF NOT EXISTS idx_sst_activities_tenant_year
  ON sst.activities (tenant_id, year) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_activities_site
  ON sst.activities (tenant_id, site_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_activities_source
  ON sst.activities (tenant_id, source_module, source_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_activities_cycle
  ON sst.activities (cycle_id);

ALTER TABLE sst.activities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activities_select ON sst.activities;
CREATE POLICY sst_activities_select ON sst.activities
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
    AND (site_id IS NULL OR app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );
DROP POLICY IF EXISTS sst_activities_write ON sst.activities;
CREATE POLICY sst_activities_write ON sst.activities
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activities FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activities TO app_backend;

DROP TRIGGER IF EXISTS trg_sst_activities_touch ON sst.activities;
CREATE TRIGGER trg_sst_activities_touch
  BEFORE UPDATE ON sst.activities
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE IF NOT EXISTS sst.activity_sources (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_id   uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  source_module text NOT NULL,
  source_id     text NOT NULL,
  site_id       uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id       uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, source_module, source_id)
);
CREATE INDEX IF NOT EXISTS idx_sst_activity_sources_source
  ON sst.activity_sources (tenant_id, source_module, source_id);
ALTER TABLE sst.activity_sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_sources_select ON sst.activity_sources;
CREATE POLICY sst_activity_sources_select ON sst.activity_sources
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
    AND (site_id IS NULL OR app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );
DROP POLICY IF EXISTS sst_activity_sources_write ON sst.activity_sources;
CREATE POLICY sst_activity_sources_write ON sst.activity_sources
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_sources FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_sources TO app_backend;

-- ---------------------------------------------------------------------------
-- 2. Programaciones individuales
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.activity_schedules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  year        integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  month       integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  planned_date date,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, year, month)
);
CREATE INDEX IF NOT EXISTS idx_sst_activity_schedules_activity
  ON sst.activity_schedules (activity_id, year, month);
ALTER TABLE sst.activity_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_schedules_select ON sst.activity_schedules;
CREATE POLICY sst_activity_schedules_select ON sst.activity_schedules
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_activity_schedules_write ON sst.activity_schedules;
CREATE POLICY sst_activity_schedules_write ON sst.activity_schedules
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_schedules FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_schedules TO app_backend;

-- ---------------------------------------------------------------------------
-- 3. Ejecuciones reales, participantes, evidencias y revisión de eficacia
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.activity_executions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_id   uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  cycle_id      uuid NOT NULL REFERENCES sst.cycles(id) ON DELETE CASCADE,
  year          integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  executed_on   date NOT NULL,
  participants  integer NOT NULL DEFAULT 0 CHECK (participants >= 0),
  responsible   text,
  evidence_path text,
  evidence_name text,
  result_summary text,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  external_key  text,
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  UNIQUE (activity_id, external_key)
);
CREATE INDEX IF NOT EXISTS idx_sst_activity_executions_activity
  ON sst.activity_executions (activity_id, executed_on) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_activity_executions_tenant_year
  ON sst.activity_executions (tenant_id, year) WHERE deleted_at IS NULL;
ALTER TABLE sst.activity_executions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_executions_select ON sst.activity_executions;
CREATE POLICY sst_activity_executions_select ON sst.activity_executions
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_activity_executions_write ON sst.activity_executions;
CREATE POLICY sst_activity_executions_write ON sst.activity_executions
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_executions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_executions TO app_backend;
DROP TRIGGER IF EXISTS trg_sst_activity_executions_touch ON sst.activity_executions;
CREATE TRIGGER trg_sst_activity_executions_touch
  BEFORE UPDATE ON sst.activity_executions
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE IF NOT EXISTS sst.activity_participants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  execution_id  uuid NOT NULL REFERENCES sst.activity_executions(id) ON DELETE CASCADE,
  activity_id   uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  employee_id   uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  participant_name text NOT NULL,
  role          text,
  attended      boolean NOT NULL DEFAULT true,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE sst.activity_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_participants_select ON sst.activity_participants;
CREATE POLICY sst_activity_participants_select ON sst.activity_participants
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_activity_participants_write ON sst.activity_participants;
CREATE POLICY sst_activity_participants_write ON sst.activity_participants
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_participants TO app_backend;

CREATE TABLE IF NOT EXISTS sst.activity_evidence (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_id   uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  execution_id  uuid REFERENCES sst.activity_executions(id) ON DELETE SET NULL,
  file_path     text NOT NULL,
  file_name     text,
  mime_type     text,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, file_path)
);
ALTER TABLE sst.activity_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_evidence_select ON sst.activity_evidence;
CREATE POLICY sst_activity_evidence_select ON sst.activity_evidence
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_activity_evidence_write ON sst.activity_evidence;
CREATE POLICY sst_activity_evidence_write ON sst.activity_evidence
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_evidence FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_evidence TO app_backend;

CREATE TABLE IF NOT EXISTS sst.activity_reviews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_id   uuid NOT NULL REFERENCES sst.activities(id) ON DELETE CASCADE,
  execution_id  uuid REFERENCES sst.activity_executions(id) ON DELETE CASCADE,
  reviewed_on   date,
  outcome       text NOT NULL DEFAULT 'pending'
                CHECK (outcome IN ('pending', 'effective', 'ineffective', 'inconclusive')),
  notes         text,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  external_key  text,
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, external_key)
);
ALTER TABLE sst.activity_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_activity_reviews_select ON sst.activity_reviews;
CREATE POLICY sst_activity_reviews_select ON sst.activity_reviews
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_activity_reviews_write ON sst.activity_reviews;
CREATE POLICY sst_activity_reviews_write ON sst.activity_reviews
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.activity_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.activity_reviews TO app_backend;
DROP TRIGGER IF EXISTS trg_sst_activity_reviews_touch ON sst.activity_reviews;
CREATE TRIGGER trg_sst_activity_reviews_touch
  BEFORE UPDATE ON sst.activity_reviews
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Reglas configurables de cobertura por estándar
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.standard_coverage_rules (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code text NOT NULL,
  require_self_assessment boolean NOT NULL DEFAULT true,
  require_verification boolean NOT NULL DEFAULT true,
  require_plan_activity boolean NOT NULL DEFAULT true,
  require_training_activity boolean NOT NULL DEFAULT true,
  require_indicator boolean NOT NULL DEFAULT false,
  notes        text,
  is_active    boolean NOT NULL DEFAULT true,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sst_coverage_rules_global
  ON sst.standard_coverage_rules (standard_code) WHERE tenant_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sst_coverage_rules_tenant
  ON sst.standard_coverage_rules (tenant_id, standard_code) WHERE tenant_id IS NOT NULL;
ALTER TABLE sst.standard_coverage_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sst_coverage_rules_select ON sst.standard_coverage_rules;
CREATE POLICY sst_coverage_rules_select ON sst.standard_coverage_rules
  FOR SELECT USING (
    (tenant_id IS NULL OR tenant_id = app.current_tenant_id())
    AND (app.has_permission('sst.read') OR app.has_permission('sst.manage'))
  );
DROP POLICY IF EXISTS sst_coverage_rules_write ON sst.standard_coverage_rules;
CREATE POLICY sst_coverage_rules_write ON sst.standard_coverage_rules
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
REVOKE ALL ON sst.standard_coverage_rules FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.standard_coverage_rules TO app_backend;
DROP TRIGGER IF EXISTS trg_sst_coverage_rules_touch ON sst.standard_coverage_rules;
CREATE TRIGGER trg_sst_coverage_rules_touch
  BEFORE UPDATE ON sst.standard_coverage_rules
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Reglas globales por defecto: conservan el comportamiento actual (4 criterios).
INSERT INTO sst.standard_coverage_rules (
  tenant_id, standard_code, require_self_assessment, require_verification,
  require_plan_activity, require_training_activity, require_indicator, notes
)
SELECT NULL, sc.code, true, true, true, true, false,
       'Regla global inicial; ajustar segǧn validaci��n normativa.'
  FROM sst.standards_catalog sc
 WHERE sc.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Ajustes iniciales documentados: estándares de dirección/recursos no exigen
-- una capacitaci��n propia; los indicadores automǫticos pueden exigir indicador.
UPDATE sst.standard_coverage_rules
   SET require_training_activity = false,
       require_indicator = (standard_code IN ('6.1.1')),
       notes = 'Sin tema de capacitaci��n obligatorio; validar alcance normativo.'
 WHERE tenant_id IS NULL AND standard_code IN ('1.1.1', '1.1.2', '1.1.3', '1.1.4');

UPDATE sst.standard_coverage_rules
   SET require_indicator = true,
       notes = 'Incluye indicador como criterio de cobertura.'
 WHERE tenant_id IS NULL AND standard_code IN ('3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '6.1.1');

-- ---------------------------------------------------------------------------
-- 5. Backfill desde el dise��o anual existente
-- ---------------------------------------------------------------------------
WITH source_items AS (
  SELECT c.id AS cycle_id, c.tenant_id, c.year, kinds.kind, item
    FROM sst.cycles c
    CROSS JOIN LATERAL (
      VALUES
        ('plan', CASE WHEN jsonb_typeof(c.design->'plan') = 'array' THEN c.design->'plan' ELSE '[]'::jsonb END),
        ('training', CASE WHEN jsonb_typeof(c.design->'training') = 'array' THEN c.design->'training' ELSE '[]'::jsonb END)
    ) AS kinds(kind, items)
    CROSS JOIN LATERAL jsonb_array_elements(kinds.items) AS item
   WHERE jsonb_typeof(item) = 'object'
     AND nullif(item->>'id', '') IS NOT NULL
)
INSERT INTO sst.activities (
  tenant_id, cycle_id, year, kind, legacy_id, title, description, status,
  source_module, source_id, responsible, progress, evidence_path, evidence_name,
  metadata
)
SELECT
  s.tenant_id,
  s.cycle_id,
  s.year,
  s.kind,
  left(s.item->>'id', 120),
  left(coalesce(nullif(trim(s.item->>'activity'), ''), nullif(trim(s.item->>'topic'), ''), 'Actividad'), 260),
  nullif(trim(coalesce(s.item->>'resource', '')), ''),
  CASE
    WHEN s.item->>'status' IN ('executed', 'cancelled') THEN s.item->>'status'
    ELSE 'planned'
  END,
  CASE
    WHEN nullif(trim(s.item->>'source'), '') IS NOT NULL THEN left(trim(s.item->>'source'), 40)
    WHEN s.item->>'id' ~ '^(plan|training)-(inspection|control|atel|sve|epi|guide)-' THEN substring(s.item->>'id' FROM '^(?:plan|training)-([a-z]+)-')
    WHEN s.item->>'id' ~ '^(plan|training)-threat-' THEN 'threat'
    WHEN s.item->>'id' ~ '^legal-' THEN 'legal'
    ELSE NULL
  END,
  CASE
    WHEN nullif(trim(s.item->>'source_ref'), '') IS NOT NULL THEN left(trim(s.item->>'source_ref'), 160)
    WHEN s.item->>'id' ~ '^(plan|training)-(inspection|control|atel|sve|epi|guide)-' THEN substring(s.item->>'id' FROM '^(?:plan|training)-[a-z]+-(.*)$')
    WHEN s.item->>'id' ~ '^(plan|training)-threat-' THEN substring(s.item->>'id' FROM '^(?:plan|training)-threat-(.*)$')
    WHEN s.item->>'id' ~ '^legal-' THEN substring(s.item->>'id' FROM '^legal-(.*)$')
    ELSE NULL
  END,
  left(coalesce(nullif(trim(s.item->>'responsible'), ''), nullif(trim(s.item->>'facilitator'), '')), 200),
  CASE WHEN (s.item->>'progress') ~ '^\d+$' THEN greatest(0, least(100, (s.item->>'progress')::int)) ELSE 0 END,
  nullif(trim(s.item->>'evidence_path'), ''),
  nullif(trim(s.item->>'evidence_name'), ''),
  jsonb_strip_nulls(jsonb_build_object(
    'legacy_months', s.item->'months',
    'legacy_execution_review', s.item->'execution_review',
    'legacy_reevaluation', s.item->'reevaluation',
    'legacy_cancel_reason', s.item->>'cancel_reason'
  ))
  FROM source_items s
ON CONFLICT (tenant_id, cycle_id, kind, legacy_id) DO NOTHING;

INSERT INTO sst.activity_schedules (tenant_id, activity_id, year, month)
SELECT a.tenant_id, a.id, a.year, m.month
  FROM sst.activities a
  CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE WHEN jsonb_typeof(a.metadata->'legacy_months') = 'array'
         THEN a.metadata->'legacy_months' ELSE '[]'::jsonb END
  ) AS month_text(value)
  CROSS JOIN LATERAL (SELECT CASE WHEN month_text.value ~ '^\d{1,2}$'
                                   THEN (month_text.value)::int END AS month) m
 WHERE m.month BETWEEN 1 AND 12
   AND a.deleted_at IS NULL
ON CONFLICT (activity_id, year, month) DO NOTHING;

INSERT INTO sst.activity_sources (tenant_id, activity_id, source_module, source_id, site_id, area_id)
SELECT a.tenant_id, a.id, a.source_module, a.source_id, a.site_id, a.area_id
  FROM sst.activities a
 WHERE a.source_module IS NOT NULL AND a.source_id IS NOT NULL
   AND a.deleted_at IS NULL
ON CONFLICT (activity_id, source_module, source_id) DO NOTHING;

INSERT INTO sst.activity_evidence (tenant_id, activity_id, file_path, file_name)
SELECT a.tenant_id, a.id, a.evidence_path, a.evidence_name
  FROM sst.activities a
 WHERE a.evidence_path IS NOT NULL AND a.deleted_at IS NULL
ON CONFLICT (activity_id, file_path) DO NOTHING;

WITH source_exec AS (
  SELECT a.id AS activity_id, a.tenant_id, a.cycle_id, a.year,
         CASE
           WHEN coalesce(a.metadata->'legacy_execution_review'->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$'
             AND substring(a.metadata->'legacy_execution_review'->>'date' FROM 1 FOR 4) = a.year::text
             THEN (a.metadata->'legacy_execution_review'->>'date')::date
           WHEN jsonb_typeof(a.metadata->'legacy_months') = 'array'
             AND (a.metadata->'legacy_months'->>0) ~ '^\d{1,2}$'
             AND (a.metadata->'legacy_months'->>0)::int BETWEEN 1 AND 12
             THEN make_date(a.year, (a.metadata->'legacy_months'->>0)::int, 1)
           ELSE make_date(a.year, 12, 31)
         END AS executed_on,
         a.metadata->'legacy_execution_review' AS review,
         a.evidence_path, a.evidence_name
    FROM sst.activities a
   WHERE a.status = 'executed' AND a.deleted_at IS NULL
)
INSERT INTO sst.activity_executions (
  tenant_id, activity_id, cycle_id, year, executed_on, evidence_path,
  evidence_name, external_key, metadata
)
SELECT tenant_id, activity_id, cycle_id, year, executed_on, evidence_path,
       evidence_name, 'legacy',
       jsonb_build_object('source', 'legacy_design_sync')
  FROM source_exec
ON CONFLICT (activity_id, external_key) DO NOTHING;

INSERT INTO sst.activity_reviews (
  tenant_id, activity_id, execution_id, reviewed_on, outcome, notes,
  external_key, metadata
)
SELECT e.tenant_id, e.activity_id, e.id,
       CASE WHEN coalesce(e.metadata->>'_unused', '') = '' THEN e.executed_on END,
       CASE WHEN a.metadata->'legacy_execution_review'->>'outcome' IN
                 ('pending', 'effective', 'ineffective', 'inconclusive')
            THEN a.metadata->'legacy_execution_review'->>'outcome'
            ELSE 'pending' END,
       nullif(trim(a.metadata->'legacy_execution_review'->>'note'), ''),
       'legacy',
       jsonb_build_object('source', 'legacy_design_sync')
  FROM sst.activity_executions e
  JOIN sst.activities a ON a.id = e.activity_id
 WHERE e.external_key = 'legacy'
   AND jsonb_typeof(a.metadata->'legacy_execution_review') = 'object'
ON CONFLICT (activity_id, external_key) DO NOTHING;

COMMIT;
