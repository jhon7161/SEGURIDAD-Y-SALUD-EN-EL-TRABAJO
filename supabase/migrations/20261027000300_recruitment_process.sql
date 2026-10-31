-- ---------------------------------------------------------------------------
-- Proceso de selección de personal (reclutamiento)
-- ---------------------------------------------------------------------------

-- Enums
DO $$ BEGIN
  CREATE TYPE app.requisition_status AS ENUM ('draft','pending_approval','approved','rejected','published','closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.vacancy_status AS ENUM ('draft','published','closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.application_status AS ENUM ('received','screening','interview','tests','references','selected','rejected','hired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.selection_decision_type AS ENUM ('advance','reject','hire');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.contract_status AS ENUM ('draft','active','terminated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Requisición de personal
CREATE TABLE IF NOT EXISTS hr.job_requisitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id         uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  position_id     uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  job_profile_id  uuid REFERENCES hr.job_profiles(id) ON DELETE SET NULL,
  title           text NOT NULL,
  description     text,
  salary_min      numeric(12,2),
  salary_max      numeric(12,2),
  justification  text,
  status          app.requisition_status NOT NULL DEFAULT 'draft',
  requested_by    uuid REFERENCES auth.users(id),
  approved_by     uuid REFERENCES auth.users(id),
  approved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_job_requisitions_tenant ON hr.job_requisitions(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_job_requisitions_status ON hr.job_requisitions(tenant_id, status) WHERE deleted_at IS NULL;

-- Vacante pública
CREATE TABLE IF NOT EXISTS hr.vacancies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  requisition_id  uuid REFERENCES hr.job_requisitions(id) ON DELETE SET NULL,
  slug            text NOT NULL,
  title           text NOT NULL,
  description     text,
  requirements    text,
  benefits        text,
  status          app.vacancy_status NOT NULL DEFAULT 'draft',
  published_at    timestamptz,
  closes_at       timestamptz,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (tenant_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_vacancies_tenant ON hr.vacancies(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_vacancies_status ON hr.vacancies(status) WHERE deleted_at IS NULL;

-- Candidato
CREATE TABLE IF NOT EXISTS hr.candidates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  full_name       text NOT NULL,
  email           extensions.citext NOT NULL,
  phone           text,
  resume_path     text,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (tenant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_candidates_tenant ON hr.candidates(tenant_id) WHERE deleted_at IS NULL;

-- Postulación
CREATE TABLE IF NOT EXISTS hr.applications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  vacancy_id      uuid NOT NULL REFERENCES hr.vacancies(id) ON DELETE CASCADE,
  candidate_id    uuid NOT NULL REFERENCES hr.candidates(id) ON DELETE CASCADE,
  status          app.application_status NOT NULL DEFAULT 'received',
  applied_at      timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (vacancy_id, candidate_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_vacancy ON hr.applications(vacancy_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON hr.applications(candidate_id) WHERE deleted_at IS NULL;

-- Etapas de selección
CREATE TABLE IF NOT EXISTS hr.selection_stages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES hr.applications(id) ON DELETE CASCADE,
  stage_name      text NOT NULL,
  stage_order     int NOT NULL DEFAULT 0,
  status          text NOT NULL DEFAULT 'pending',
  notes           text,
  reviewer_id     uuid REFERENCES auth.users(id),
  decided_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_selection_stages_app ON hr.selection_stages(application_id);

-- Decisiones de selección
CREATE TABLE IF NOT EXISTS hr.selection_decisions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES hr.applications(id) ON DELETE CASCADE,
  decision        app.selection_decision_type NOT NULL,
  reason          text,
  decided_by      uuid REFERENCES auth.users(id),
  decided_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_selection_decisions_app ON hr.selection_decisions(application_id);

-- Contrato de empleo
CREATE TABLE IF NOT EXISTS hr.employment_contracts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  candidate_id    uuid REFERENCES hr.candidates(id) ON DELETE SET NULL,
  contract_type   text NOT NULL,
  start_date      date NOT NULL,
  end_date        date,
  salary          numeric(12,2),
  status          app.contract_status NOT NULL DEFAULT 'draft',
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_employment_contracts_employee ON hr.employment_contracts(employee_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_employment_contracts_tenant ON hr.employment_contracts(tenant_id) WHERE deleted_at IS NULL;

-- Triggers updated_at (reutilizar app.touch_updated_at si existe)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_job_requisitions_updated_at') THEN
    CREATE TRIGGER trg_job_requisitions_updated_at
      BEFORE UPDATE ON hr.job_requisitions
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_vacancies_updated_at') THEN
    CREATE TRIGGER trg_vacancies_updated_at
      BEFORE UPDATE ON hr.vacancies
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_candidates_updated_at') THEN
    CREATE TRIGGER trg_candidates_updated_at
      BEFORE UPDATE ON hr.candidates
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_applications_updated_at') THEN
    CREATE TRIGGER trg_applications_updated_at
      BEFORE UPDATE ON hr.applications
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_selection_stages_updated_at') THEN
    CREATE TRIGGER trg_selection_stages_updated_at
      BEFORE UPDATE ON hr.selection_stages
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_employment_contracts_updated_at') THEN
    CREATE TRIGGER trg_employment_contracts_updated_at
      BEFORE UPDATE ON hr.employment_contracts
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
END $$;

-- RLS
ALTER TABLE hr.job_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.selection_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.selection_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employment_contracts ENABLE ROW LEVEL SECURITY;

-- Policies: member select/update/create/delete based on permissions
-- job_requisitions
CREATE POLICY job_requisitions_member_select ON hr.job_requisitions
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY job_requisitions_member_insert ON hr.job_requisitions
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY job_requisitions_member_update ON hr.job_requisitions
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY job_requisitions_member_delete ON hr.job_requisitions
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY job_requisitions_platform_all ON hr.job_requisitions
  FOR ALL USING (app.is_platform_admin());

-- vacancies
CREATE POLICY vacancies_member_select ON hr.vacancies
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY vacancies_member_insert ON hr.vacancies
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY vacancies_member_update ON hr.vacancies
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY vacancies_member_delete ON hr.vacancies
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY vacancies_platform_all ON hr.vacancies
  FOR ALL USING (app.is_platform_admin());

-- candidates
CREATE POLICY candidates_member_select ON hr.candidates
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY candidates_member_insert ON hr.candidates
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY candidates_member_update ON hr.candidates
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY candidates_member_delete ON hr.candidates
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY candidates_platform_all ON hr.candidates
  FOR ALL USING (app.is_platform_admin());

-- applications
CREATE POLICY applications_member_select ON hr.applications
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY applications_member_insert ON hr.applications
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY applications_member_update ON hr.applications
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY applications_member_delete ON hr.applications
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY applications_platform_all ON hr.applications
  FOR ALL USING (app.is_platform_admin());

-- selection_stages
CREATE POLICY selection_stages_member_select ON hr.selection_stages
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY selection_stages_member_insert ON hr.selection_stages
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_stages_member_update ON hr.selection_stages
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_stages_member_delete ON hr.selection_stages
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_stages_platform_all ON hr.selection_stages
  FOR ALL USING (app.is_platform_admin());

-- selection_decisions
CREATE POLICY selection_decisions_member_select ON hr.selection_decisions
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY selection_decisions_member_insert ON hr.selection_decisions
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_decisions_member_update ON hr.selection_decisions
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_decisions_member_delete ON hr.selection_decisions
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY selection_decisions_platform_all ON hr.selection_decisions
  FOR ALL USING (app.is_platform_admin());

-- employment_contracts
CREATE POLICY employment_contracts_member_select ON hr.employment_contracts
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.read'));
CREATE POLICY employment_contracts_member_insert ON hr.employment_contracts
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY employment_contracts_member_update ON hr.employment_contracts
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY employment_contracts_member_delete ON hr.employment_contracts
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('recruitment.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY employment_contracts_platform_all ON hr.employment_contracts
  FOR ALL USING (app.is_platform_admin());

-- Vista pública de vacantes (SECURITY DEFINER)
CREATE OR REPLACE VIEW public.vacancies AS
SELECT v.id, v.slug, v.title, v.description, v.requirements, v.benefits,
       v.published_at, v.closes_at, t.display_name, t.slug AS tenant_slug,
       t.logo_url, t.primary_color, t.city, t.department
  FROM hr.vacancies v
  JOIN core.tenants t ON t.id = v.tenant_id
 WHERE v.status = 'published'
   AND v.deleted_at IS NULL
   AND t.status IN ('onboarding','active')
   AND t.deleted_at IS NULL;

ALTER VIEW public.vacancies SET (security_invoker = false);
GRANT SELECT ON public.vacancies TO anon, authenticated, app_backend;

-- Permisos de reclutamiento en core.permissions (si no existen)
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('recruitment.read','recruitment','read','Ver requisiciones, vacantes y candidatos','tenant',true),
  ('recruitment.create','recruitment','create','Crear requisiciones y vacantes','tenant',true),
  ('recruitment.update','recruitment','update','Actualizar y gestionar selección','tenant',true),
  ('recruitment.delete','recruitment','delete','Eliminar requisiciones y vacantes','tenant',true)
ON CONFLICT (code) DO NOTHING;
