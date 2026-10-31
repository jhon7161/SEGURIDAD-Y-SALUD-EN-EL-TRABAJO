-- ============================================================================
-- OPTIMUS · Reglas de incapacidad, recargos y programación M/T/N/L
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Parámetros de recargos y reglas de incapacidad
-- ---------------------------------------------------------------------------
ALTER TABLE nm.shift_settings
  ADD COLUMN IF NOT EXISTS night_start_time time NOT NULL DEFAULT '19:00',
  ADD COLUMN IF NOT EXISTS night_end_time time NOT NULL DEFAULT '06:00',
  ADD COLUMN IF NOT EXISTS night_surcharge_pct numeric(5,2) NOT NULL DEFAULT 35
    CHECK (night_surcharge_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS extra_day_pct numeric(5,2) NOT NULL DEFAULT 25
    CHECK (extra_day_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS extra_night_pct numeric(5,2) NOT NULL DEFAULT 75
    CHECK (extra_night_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS sunday_day_pct numeric(5,2) NOT NULL DEFAULT 90
    CHECK (sunday_day_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS sunday_night_pct numeric(5,2) NOT NULL DEFAULT 125
    CHECK (sunday_night_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS extra_sunday_day_pct numeric(5,2) NOT NULL DEFAULT 115
    CHECK (extra_sunday_day_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS extra_sunday_night_pct numeric(5,2) NOT NULL DEFAULT 165
    CHECK (extra_sunday_night_pct BETWEEN 0 AND 200),
  ADD COLUMN IF NOT EXISTS ensure_minimum_wage boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS incapacity_rules jsonb NOT NULL DEFAULT
    '[
      {"from_day":1,"to_day":2,"payer":"Empleador","percentage":66.67},
      {"from_day":3,"to_day":90,"payer":"EPS","percentage":66.67},
      {"from_day":91,"to_day":180,"payer":"EPS","percentage":50},
      {"from_day":181,"to_day":540,"payer":"Fondo de pensiones","percentage":50},
      {"from_day":541,"to_day":null,"payer":"EPS","percentage":50}
    ]'::jsonb;

UPDATE nm.shift_settings
   SET smmlv = 1750905
 WHERE smmlv = 1423500;

-- ---------------------------------------------------------------------------
-- 2. Turnos: festivos, adicionales y horas extra
-- ---------------------------------------------------------------------------
ALTER TABLE nm.shift_assignments
  ADD COLUMN IF NOT EXISTS is_holiday boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_additional boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS extra_hours numeric(4,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'shift_assignments_extra_hours_check'
       AND conrelid = 'nm.shift_assignments'::regclass
  ) THEN
    ALTER TABLE nm.shift_assignments
      ADD CONSTRAINT shift_assignments_extra_hours_check
      CHECK (extra_hours BETWEEN 0 AND 12);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_assignments_normal_day
  ON nm.shift_assignments (tenant_id, employee_id, shift_date)
  WHERE deleted_at IS NULL AND is_additional = false;

-- ---------------------------------------------------------------------------
-- 3. Grupos de rotación M/T/N/L
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.shift_groups (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code         text NOT NULL,
  name         text NOT NULL,
  sequence     text NOT NULL DEFAULT 'M,T,N,L',
  start_offset integer NOT NULL DEFAULT 0,
  color        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS nm.shift_group_members (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  group_id    uuid NOT NULL REFERENCES nm.shift_groups(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_shift_group_members_group
  ON nm.shift_group_members (tenant_id, group_id);

ALTER TABLE nm.shift_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.shift_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_groups_member_select ON nm.shift_groups;
CREATE POLICY shift_groups_member_select ON nm.shift_groups
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
  );

DROP POLICY IF EXISTS shift_groups_member_write ON nm.shift_groups;
CREATE POLICY shift_groups_member_write ON nm.shift_groups
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_groups_platform_all ON nm.shift_groups;
CREATE POLICY shift_groups_platform_all ON nm.shift_groups
  FOR ALL USING (app.is_platform_admin());

DROP POLICY IF EXISTS shift_group_members_member_select ON nm.shift_group_members;
CREATE POLICY shift_group_members_member_select ON nm.shift_group_members
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
  );

DROP POLICY IF EXISTS shift_group_members_member_write ON nm.shift_group_members;
CREATE POLICY shift_group_members_member_write ON nm.shift_group_members
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_group_members_platform_all ON nm.shift_group_members;
CREATE POLICY shift_group_members_platform_all ON nm.shift_group_members
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON nm.shift_groups TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON nm.shift_group_members TO app_backend;

-- ---------------------------------------------------------------------------
-- 4. Plantillas M/T/N y grupos base
-- ---------------------------------------------------------------------------
UPDATE nm.shift_templates
   SET name = 'Oficina · mañana 6 horas',
       start_time = '07:00',
       end_time = '13:00',
       break_minutes = 0,
       hours = 6,
       notes = 'Jornada de mañana de 6 horas, cubre de 07:00 a 13:00.',
       updated_at = now()
 WHERE code = 'OFICINA-6H' AND deleted_at IS NULL;

INSERT INTO nm.shift_templates
  (tenant_id, code, name, kind, start_time, end_time, break_minutes, hours,
   days_of_week, legal_basis, notes)
SELECT
  t.id,
  'OFICINA-6H-T',
  'Oficina · tarde 6 horas',
  'oficina',
  '13:00',
  '19:00',
  0,
  6,
  '1,2,3,4,5',
  'Código Sustantivo del Trabajo y Ley 2101 de 2021',
  'Jornada de tarde de 6 horas, cubre de 13:00 a 19:00.'
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_templates st
   WHERE st.tenant_id = t.id AND st.code = 'OFICINA-6H-T' AND st.deleted_at IS NULL
);

INSERT INTO nm.shift_templates
  (tenant_id, code, name, kind, start_time, end_time, break_minutes, hours,
   days_of_week, legal_basis, notes)
SELECT
  t.id,
  'OFICINA-12H-N',
  'Oficina · noche 12 horas',
  'oficina',
  '19:00',
  '07:00',
  0,
  12,
  '1,2,3,4,5,6,7',
  'Código Sustantivo del Trabajo y Ley 2101 de 2021',
  'Cubre la noche completa de 19:00 a 07:00; incluye recargo nocturno.'
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_templates st
   WHERE st.tenant_id = t.id AND st.code = 'OFICINA-12H-N' AND st.deleted_at IS NULL
);

INSERT INTO nm.shift_groups
  (tenant_id, code, name, sequence, start_offset, color)
SELECT t.id, v.code, v.name, v.sequence, v.start_offset, v.color
FROM core.tenants t
CROSS JOIN (
  VALUES
    ('A', 'Grupo A', 'M,T,N,L', 0, '#0047AB'),
    ('B', 'Grupo B', 'M,T,N,L', 1, '#4A85BE'),
    ('C', 'Grupo C', 'M,T,N,L', 2, '#B11226'),
    ('D', 'Grupo D', 'M,T,N,L', 3, '#A8A9AD')
) AS v(code, name, sequence, start_offset, color)
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_groups g
   WHERE g.tenant_id = t.id AND g.code = v.code
);

COMMIT;
