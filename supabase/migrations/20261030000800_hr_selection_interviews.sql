-- ============================================================================
-- VAMOSTIO · Agenda de entrevistas del proceso de selección
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS hr.selection_interviews (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  application_id           uuid NOT NULL REFERENCES hr.applications(id) ON DELETE CASCADE,
  stage_id                 uuid REFERENCES hr.selection_stages(id) ON DELETE SET NULL,
  interview_type           text NOT NULL DEFAULT 'entrevista' CHECK (interview_type IN (
    'entrevista', 'tecnica', 'psicologica', 'panel', 'visita', 'prueba', 'otra'
  )),
  platform                 text NOT NULL DEFAULT 'presencial' CHECK (platform IN (
    'google_meet', 'zoom', 'teams', 'whatsapp', 'telefono', 'presencial', 'otra'
  )),
  meeting_url              text,
  meeting_code             text,
  meeting_password         text,
  location                 text,
  scheduled_at             timestamptz NOT NULL,
  duration_minutes         integer NOT NULL DEFAULT 45
                           CHECK (duration_minutes BETWEEN 15 AND 480),
  interviewer_user_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  interviewer_employee_id  uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  status                   text NOT NULL DEFAULT 'scheduled' CHECK (status IN (
    'scheduled', 'completed', 'canceled', 'no_show'
  )),
  candidate_confirmed      boolean NOT NULL DEFAULT false,
  score                    numeric(5,2)
                           CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  recommendation           text CHECK (recommendation IN ('advance', 'hold', 'reject')),
  strengths                text,
  concerns                 text,
  feedback                 text,
  notes                    text,
  metadata                 jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by               uuid REFERENCES auth.users(id),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz,
  CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_selection_interviews_tenant
  ON hr.selection_interviews (tenant_id, scheduled_at)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_selection_interviews_application
  ON hr.selection_interviews (application_id, scheduled_at)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_selection_interviews_status
  ON hr.selection_interviews (tenant_id, status, scheduled_at)
  WHERE deleted_at IS NULL;

ALTER TABLE hr.selection_interviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY selection_interviews_member_select ON hr.selection_interviews
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('recruitment.read')
  );

CREATE POLICY selection_interviews_member_insert ON hr.selection_interviews
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('recruitment.update')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY selection_interviews_member_update ON hr.selection_interviews
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('recruitment.update')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('recruitment.update')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY selection_interviews_member_delete ON hr.selection_interviews
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('recruitment.update')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON hr.selection_interviews TO app_backend;

DROP TRIGGER IF EXISTS trg_selection_interviews_touch ON hr.selection_interviews;
CREATE TRIGGER trg_selection_interviews_touch
  BEFORE UPDATE ON hr.selection_interviews
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_selection_interviews_audit ON hr.selection_interviews;
CREATE TRIGGER trg_selection_interviews_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.selection_interviews
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
