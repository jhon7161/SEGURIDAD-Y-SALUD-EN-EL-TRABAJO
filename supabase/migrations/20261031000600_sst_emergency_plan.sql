-- ============================================================================
-- OPTIMUS · Plan de emergencias, brigadas y evidencias
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Plan de emergencias por sede
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.emergency_plans (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  title             text NOT NULL,
  version           text NOT NULL DEFAULT '1.0',
  status            text NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'approved', 'active', 'archived')),
  scope             text,
  objectives        text,
  responsibilities  text,
  effective_date    date,
  review_date       date,
  approved_at       timestamptz,
  approved_by       uuid REFERENCES auth.users(id),
  document_path     text,
  document_name     text,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_emergency_plans_tenant
  ON sst.emergency_plans (tenant_id, site_id, status)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Brigadas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.emergency_brigades (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  plan_id           uuid REFERENCES sst.emergency_plans(id) ON DELETE SET NULL,
  name              text NOT NULL,
  brigade_type      text NOT NULL DEFAULT 'mixta'
                    CHECK (brigade_type IN (
                      'evacuacion', 'primeros_auxilios', 'contra_incendios',
                      'comunicaciones', 'rescate', 'mixta', 'otra'
                    )),
  status            text NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'active', 'inactive')),
  formed_at         date,
  act_document_path text,
  act_document_name text,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_emergency_brigades_tenant
  ON sst.emergency_brigades (tenant_id, site_id, status)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. Conformación jerárquica de la brigada
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.emergency_brigade_members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  brigade_id        uuid NOT NULL REFERENCES sst.emergency_brigades(id) ON DELETE CASCADE,
  employee_id       uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  role              text NOT NULL DEFAULT 'brigadista'
                    CHECK (role IN (
                      'jefe_brigada', 'subjefe', 'coordinador',
                      'brigadista', 'suplente'
                    )),
  hierarchy_level   integer NOT NULL DEFAULT 1
                    CHECK (hierarchy_level BETWEEN 1 AND 20),
  start_date        date,
  end_date          date,
  status            text NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive')),
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz,
  UNIQUE (brigade_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_emergency_brigade_members
  ON sst.emergency_brigade_members (tenant_id, brigade_id, hierarchy_level)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 4. Simulacros y situaciones reales
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.emergency_drills (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  plan_id           uuid REFERENCES sst.emergency_plans(id) ON DELETE SET NULL,
  brigade_id        uuid REFERENCES sst.emergency_brigades(id) ON DELETE SET NULL,
  drill_type        text NOT NULL DEFAULT 'simulacro'
                    CHECK (drill_type IN ('simulacro', 'emergencia_real')),
  title             text NOT NULL,
  scheduled_date    date,
  executed_at       timestamptz,
  status            text NOT NULL DEFAULT 'planned'
                    CHECK (status IN ('planned', 'executed', 'cancelled')),
  scenario          text,
  participants_count integer CHECK (participants_count IS NULL OR participants_count >= 0),
  findings          text,
  actions           text,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_emergency_drills_tenant
  ON sst.emergency_drills (tenant_id, site_id, scheduled_date)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 5. Evidencias: plan, acta, certificados, simulacros y emergencias reales
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.emergency_evidence (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  plan_id           uuid REFERENCES sst.emergency_plans(id) ON DELETE CASCADE,
  brigade_id        uuid REFERENCES sst.emergency_brigades(id) ON DELETE CASCADE,
  member_id         uuid REFERENCES sst.emergency_brigade_members(id) ON DELETE CASCADE,
  drill_id          uuid REFERENCES sst.emergency_drills(id) ON DELETE CASCADE,
  evidence_type     text NOT NULL
                    CHECK (evidence_type IN (
                      'plan_document', 'brigade_act', 'course_certificate',
                      'drill_evidence', 'real_emergency_evidence', 'other'
                    )),
  title             text NOT NULL,
  course_name       text,
  file_path         text NOT NULL,
  file_name         text NOT NULL,
  issued_at         date,
  expires_at        date,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_emergency_evidence_tenant
  ON sst.emergency_evidence (tenant_id, evidence_type)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_emergency_evidence_targets
  ON sst.emergency_evidence (tenant_id, plan_id, brigade_id, member_id, drill_id)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 6. RLS y permisos
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'emergency_plans', 'emergency_brigades', 'emergency_brigade_members',
    'emergency_drills', 'emergency_evidence'
  ] LOOP
    EXECUTE format('ALTER TABLE sst.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON sst.%I', t || '_member_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.read''))',
      t || '_member_select', t
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON sst.%I', t || '_member_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR ALL USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id)) WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id))',
      t || '_member_write', t
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON sst.%I', t || '_platform_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR ALL USING (app.is_platform_admin())',
      t || '_platform_all', t
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON sst.%I TO app_backend', t);
  END LOOP;
END $$;

COMMIT;
