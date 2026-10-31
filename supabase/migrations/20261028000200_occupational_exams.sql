-- Módulo SST: Exámenes Médicos Ocupacionales (EMO) y recomendaciones/restricciones.

DO $$ BEGIN
  CREATE TYPE app.emo_type AS ENUM ('ingreso','periodica','post_incapacidad','egreso');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.emo_status AS ENUM (
    'pending','scheduled','performed','pending_result','finished','cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.emo_concept AS ENUM (
    'apto','apto_con_restricciones','no_apto','aplazado'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.recommendation_kind AS ENUM ('recommendation','restriction');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS sst.occupational_exams (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid REFERENCES hr.employees(id) ON DELETE CASCADE,
  candidate_id    uuid REFERENCES hr.candidates(id) ON DELETE SET NULL,
  site_id         uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id         uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  exam_type       app.emo_type NOT NULL,
  status          app.emo_status NOT NULL DEFAULT 'pending',
  scheduled_date  date,
  performed_date  date,
  provider_name   text,
  concept         app.emo_concept,
  result_summary  text,
  document_path   text,
  next_exam_date  date,
  notes           text,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  CHECK (employee_id IS NOT NULL OR candidate_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_occupational_exams_tenant
  ON sst.occupational_exams(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_occupational_exams_employee
  ON sst.occupational_exams(employee_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_occupational_exams_next
  ON sst.occupational_exams(next_exam_date) WHERE deleted_at IS NULL;

ALTER TABLE sst.occupational_exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY occupational_exams_member_select ON sst.occupational_exams
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
CREATE POLICY occupational_exams_member_insert ON sst.occupational_exams
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY occupational_exams_member_update ON sst.occupational_exams
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY occupational_exams_platform_all ON sst.occupational_exams
  FOR ALL USING (app.is_platform_admin());

CREATE TABLE IF NOT EXISTS sst.occupational_recommendations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  exam_id         uuid REFERENCES sst.occupational_exams(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  kind            app.recommendation_kind NOT NULL,
  description     text NOT NULL,
  is_permanent    boolean NOT NULL DEFAULT false,
  start_date      date,
  end_date        date,
  status          text NOT NULL DEFAULT 'active',
  notes           text,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_occupational_recommendations_tenant
  ON sst.occupational_recommendations(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_occupational_recommendations_employee
  ON sst.occupational_recommendations(employee_id) WHERE deleted_at IS NULL;

ALTER TABLE sst.occupational_recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY occupational_recommendations_member_select ON sst.occupational_recommendations
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
CREATE POLICY occupational_recommendations_member_insert ON sst.occupational_recommendations
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY occupational_recommendations_member_update ON sst.occupational_recommendations
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY occupational_recommendations_platform_all ON sst.occupational_recommendations
  FOR ALL USING (app.is_platform_admin());

ALTER TABLE hr.document_compliance
  ADD COLUMN IF NOT EXISTS blocks_shift boolean NOT NULL DEFAULT true;

UPDATE hr.document_compliance
   SET blocks_shift = false
 WHERE document_type IN ('recommendation','restriction')
   AND deleted_at IS NULL;

CREATE OR REPLACE FUNCTION app.employee_has_blocked_documents(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM hr.document_compliance c
     WHERE c.tenant_id = p_tenant_id
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.blocks_shift
       AND c.status = 'blocked'
  );
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_occupational_exams_updated_at') THEN
    CREATE TRIGGER trg_occupational_exams_updated_at
      BEFORE UPDATE ON sst.occupational_exams
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_occupational_recommendations_updated_at') THEN
    CREATE TRIGGER trg_occupational_recommendations_updated_at
      BEFORE UPDATE ON sst.occupational_recommendations
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
END $$;
