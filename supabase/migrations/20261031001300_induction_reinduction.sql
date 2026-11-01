-- ============================================================================
-- Inducción y reinducción por empresa
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.induction_courses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  title             text NOT NULL,
  description       text,
  kind              text NOT NULL DEFAULT 'induccion'
                    CHECK (kind IN ('induccion', 'reinduccion')),
  passing_score     integer NOT NULL DEFAULT 80
                    CHECK (passing_score BETWEEN 1 AND 100),
  validity_months   integer NOT NULL DEFAULT 12
                    CHECK (validity_months BETWEEN 1 AND 120),
  material_path     text,
  material_file_name text,
  is_active         boolean NOT NULL DEFAULT true,
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_induction_courses_tenant
  ON sst.induction_courses (tenant_id, is_active)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.induction_questions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  course_id         uuid NOT NULL REFERENCES sst.induction_courses(id) ON DELETE CASCADE,
  question          text NOT NULL,
  options           jsonb NOT NULL,
  correct_index     integer NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  sort_order        integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CONSTRAINT induction_questions_options_array
    CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) = 4)
);

CREATE INDEX IF NOT EXISTS idx_induction_questions_course
  ON sst.induction_questions (tenant_id, course_id, sort_order)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS hr.induction_attempts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id       uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  course_id         uuid NOT NULL REFERENCES sst.induction_courses(id) ON DELETE CASCADE,
  answers           jsonb NOT NULL DEFAULT '[]'::jsonb,
  score             numeric(5,2) NOT NULL DEFAULT 0,
  passed            boolean NOT NULL DEFAULT false,
  completed_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_induction_attempts_employee
  ON hr.induction_attempts (tenant_id, employee_id, course_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS hr.induction_certificates (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id       uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  course_id         uuid NOT NULL REFERENCES sst.induction_courses(id) ON DELETE CASCADE,
  attempt_id        uuid NOT NULL REFERENCES hr.induction_attempts(id) ON DELETE CASCADE,
  certificate_number text NOT NULL,
  score             numeric(5,2) NOT NULL,
  issued_at         date NOT NULL DEFAULT current_date,
  expires_at        date,
  file_path         text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, certificate_number)
);

CREATE INDEX IF NOT EXISTS idx_induction_certificates_employee
  ON hr.induction_certificates (tenant_id, employee_id, course_id, issued_at DESC);

ALTER TABLE sst.induction_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.induction_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.induction_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.induction_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS induction_courses_select ON sst.induction_courses;
CREATE POLICY induction_courses_select ON sst.induction_courses
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND (is_active OR app.has_permission('sst.manage'))
  );

DROP POLICY IF EXISTS induction_courses_write ON sst.induction_courses;
CREATE POLICY induction_courses_write ON sst.induction_courses
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS induction_questions_select ON sst.induction_questions;
CREATE POLICY induction_questions_select ON sst.induction_questions
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM sst.induction_courses c
       WHERE c.id = course_id
         AND c.tenant_id = app.current_tenant_id()
         AND c.deleted_at IS NULL
         AND (c.is_active OR app.has_permission('sst.manage'))
    )
  );

DROP POLICY IF EXISTS induction_questions_write ON sst.induction_questions;
CREATE POLICY induction_questions_write ON sst.induction_questions
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS induction_attempts_select ON hr.induction_attempts;
CREATE POLICY induction_attempts_select ON hr.induction_attempts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS induction_attempts_insert ON hr.induction_attempts;
CREATE POLICY induction_attempts_insert ON hr.induction_attempts
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS induction_certificates_select ON hr.induction_certificates;
CREATE POLICY induction_certificates_select ON hr.induction_certificates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS induction_certificates_write ON hr.induction_certificates;
CREATE POLICY induction_certificates_write ON hr.induction_certificates
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.induction_courses TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.induction_questions TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON hr.induction_attempts TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON hr.induction_certificates TO app_backend;

COMMIT;
