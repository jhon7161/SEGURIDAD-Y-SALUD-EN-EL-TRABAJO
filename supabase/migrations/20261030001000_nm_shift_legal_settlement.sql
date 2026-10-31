-- ============================================================================
-- OPTIMUS · Turnos legales, liquidación y afectación por ausencias
-- Normativa colombiana: jornadas de oficina de 6 y 8 horas.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Parámetros configurables de liquidación
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.shift_settings (
  tenant_id                 uuid PRIMARY KEY REFERENCES core.tenants(id) ON DELETE CASCADE,
  smmlv                     numeric(14,2) NOT NULL DEFAULT 1423500
                            CHECK (smmlv > 0),
  transport_allowance       numeric(14,2) NOT NULL DEFAULT 200000
                            CHECK (transport_allowance >= 0),
  transport_salary_cap_smmlv numeric(5,2) NOT NULL DEFAULT 2
                            CHECK (transport_salary_cap_smmlv > 0),
  eps_incapacity_pct        numeric(5,2) NOT NULL DEFAULT 66.67
                            CHECK (eps_incapacity_pct BETWEEN 0 AND 100),
  eps_incapacity_alt_pct    numeric(5,2) NOT NULL DEFAULT 50
                            CHECK (eps_incapacity_alt_pct BETWEEN 0 AND 100),
  arl_pct                   numeric(5,2) NOT NULL DEFAULT 100
                            CHECK (arl_pct BETWEEN 0 AND 100),
  license_pct               numeric(5,2) NOT NULL DEFAULT 100
                            CHECK (license_pct BETWEEN 0 AND 100),
  employer_first_days       integer NOT NULL DEFAULT 3
                            CHECK (employer_first_days BETWEEN 0 AND 30),
  employer_first_days_pct   numeric(5,2) NOT NULL DEFAULT 66.67
                            CHECK (employer_first_days_pct BETWEEN 0 AND 100),
  notes                     text,
  updated_by                uuid REFERENCES auth.users(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE nm.shift_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_settings_member_select ON nm.shift_settings;
CREATE POLICY shift_settings_member_select ON nm.shift_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
  );

DROP POLICY IF EXISTS shift_settings_member_write ON nm.shift_settings;
CREATE POLICY shift_settings_member_write ON nm.shift_settings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_settings_platform_all ON nm.shift_settings;
CREATE POLICY shift_settings_platform_all ON nm.shift_settings
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON nm.shift_settings TO app_backend;

-- ---------------------------------------------------------------------------
-- 2. Plantillas de turno
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.shift_templates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code            text NOT NULL,
  name            text NOT NULL,
  kind            text NOT NULL DEFAULT 'oficina'
                  CHECK (kind IN ('oficina', 'operativo', 'especial')),
  start_time      time NOT NULL,
  end_time        time NOT NULL,
  break_minutes   integer NOT NULL DEFAULT 0
                  CHECK (break_minutes BETWEEN 0 AND 240),
  hours           numeric(4,2) NOT NULL
                  CHECK (hours > 0 AND hours <= 24),
  days_of_week    text NOT NULL DEFAULT '1,2,3,4,5',
  legal_basis     text,
  notes           text,
  is_active       boolean NOT NULL DEFAULT true,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_templates_code
  ON nm.shift_templates (tenant_id, code)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_shift_templates_tenant
  ON nm.shift_templates (tenant_id, is_active)
  WHERE deleted_at IS NULL;

ALTER TABLE nm.shift_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_templates_member_select ON nm.shift_templates;
CREATE POLICY shift_templates_member_select ON nm.shift_templates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
  );

DROP POLICY IF EXISTS shift_templates_member_write ON nm.shift_templates;
CREATE POLICY shift_templates_member_write ON nm.shift_templates
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_templates_platform_all ON nm.shift_templates;
CREATE POLICY shift_templates_platform_all ON nm.shift_templates
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON nm.shift_templates TO app_backend;

-- ---------------------------------------------------------------------------
-- 3. Ampliar el cuadro de turnos
-- ---------------------------------------------------------------------------
ALTER TABLE nm.shift_assignments
  ADD COLUMN IF NOT EXISTS template_id uuid
    REFERENCES nm.shift_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hours numeric(4,2),
  ADD COLUMN IF NOT EXISTS break_minutes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shift_kind text NOT NULL DEFAULT 'oficina',
  ADD COLUMN IF NOT EXISTS absence_request_id uuid
    REFERENCES hr.employee_requests(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS absence_type text;

UPDATE nm.shift_assignments
   SET hours = GREATEST(
     ROUND(
       (
         CASE
           WHEN end_time > start_time
             THEN EXTRACT(EPOCH FROM (end_time - start_time))
           ELSE EXTRACT(EPOCH FROM (end_time - start_time + interval '24 hours'))
         END
       ) / 3600.0 - (break_minutes / 60.0),
       2
     ),
     0.5
   )
 WHERE hours IS NULL;

ALTER TABLE nm.shift_assignments
  ALTER COLUMN hours SET DEFAULT 8,
  ALTER COLUMN hours SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'shift_assignments_hours_check'
       AND conrelid = 'nm.shift_assignments'::regclass
  ) THEN
    ALTER TABLE nm.shift_assignments
      ADD CONSTRAINT shift_assignments_hours_check
      CHECK (hours > 0 AND hours <= 24);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'shift_assignments_kind_check'
       AND conrelid = 'nm.shift_assignments'::regclass
  ) THEN
    ALTER TABLE nm.shift_assignments
      ADD CONSTRAINT shift_assignments_kind_check
      CHECK (shift_kind IN ('oficina', 'operativo', 'especial'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_shift_assignments_absence
  ON nm.shift_assignments (tenant_id, absence_request_id)
  WHERE deleted_at IS NULL AND absence_request_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 4. Regla de pago en las novedades
-- ---------------------------------------------------------------------------
ALTER TABLE hr.employee_requests
  ADD COLUMN IF NOT EXISTS incapacity_origin text,
  ADD COLUMN IF NOT EXISTS payment_rule text,
  ADD COLUMN IF NOT EXISTS payment_percentage numeric(5,2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'employee_requests_origin_check'
       AND conrelid = 'hr.employee_requests'::regclass
  ) THEN
    ALTER TABLE hr.employee_requests
      ADD CONSTRAINT employee_requests_origin_check
      CHECK (
        incapacity_origin IS NULL
        OR incapacity_origin IN ('eps', 'arl')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'employee_requests_payment_rule_check'
       AND conrelid = 'hr.employee_requests'::regclass
  ) THEN
    ALTER TABLE hr.employee_requests
      ADD CONSTRAINT employee_requests_payment_rule_check
      CHECK (
        payment_rule IS NULL
        OR payment_rule IN ('eps_66', 'eps_50', 'arl_100', 'license_100')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'employee_requests_payment_pct_check'
       AND conrelid = 'hr.employee_requests'::regclass
  ) THEN
    ALTER TABLE hr.employee_requests
      ADD CONSTRAINT employee_requests_payment_pct_check
      CHECK (
        payment_percentage IS NULL
        OR payment_percentage BETWEEN 0 AND 100
      );
  END IF;
END $$;

-- Valores iniciales para las empresas existentes.
INSERT INTO nm.shift_settings (tenant_id)
SELECT id FROM core.tenants
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO nm.shift_templates
  (tenant_id, code, name, kind, start_time, end_time, break_minutes, hours,
   days_of_week, legal_basis, notes)
SELECT
  t.id,
  'OFICINA-8H',
  'Oficina · jornada 8 horas',
  'oficina',
  '08:00',
  '17:00',
  60,
  8,
  '1,2,3,4,5',
  'Código Sustantivo del Trabajo y Ley 2101 de 2021',
  'Jornada diurna de oficina con una hora de almuerzo.'
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_templates st
   WHERE st.tenant_id = t.id AND st.code = 'OFICINA-8H' AND st.deleted_at IS NULL
);

INSERT INTO nm.shift_templates
  (tenant_id, code, name, kind, start_time, end_time, break_minutes, hours,
   days_of_week, legal_basis, notes)
SELECT
  t.id,
  'OFICINA-6H',
  'Oficina · jornada 6 horas',
  'oficina',
  '08:00',
  '14:00',
  0,
  6,
  '1,2,3,4,5',
  'Código Sustantivo del Trabajo y Ley 2101 de 2021',
  'Jornada parcial de oficina sin pausa de almuerzo.'
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_templates st
   WHERE st.tenant_id = t.id AND st.code = 'OFICINA-6H' AND st.deleted_at IS NULL
);

-- Reglas iniciales para novedades aprobadas existentes.
UPDATE hr.employee_requests
   SET payment_rule = CASE
         WHEN request_type = 'incapacidad' THEN 'eps_66'
         WHEN request_type IN ('licencia', 'vacaciones', 'permiso') THEN 'license_100'
         ELSE NULL
       END,
       payment_percentage = CASE
         WHEN request_type = 'incapacidad' THEN 66.67
         WHEN request_type IN ('licencia', 'vacaciones', 'permiso') THEN 100
         ELSE NULL
       END
 WHERE status = 'approved'
   AND payment_rule IS NULL
   AND request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso');

-- Reflejar las novedades ya aprobadas en el cuadro de turnos.
UPDATE nm.shift_assignments s
   SET status = er.request_type::text,
       absence_request_id = er.id,
       absence_type = er.request_type::text,
       updated_at = now()
  FROM hr.employee_requests er
 WHERE er.tenant_id = s.tenant_id
   AND er.employee_id = s.employee_id
   AND er.status = 'approved'
   AND er.request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso')
   AND s.shift_date BETWEEN er.start_date AND COALESCE(er.end_date, er.start_date)
   AND s.deleted_at IS NULL;

COMMIT;
