-- ============================================================================
-- VAMOSTIO · Perfil sociodemográfico flexible, tallas y estabilidad laboral
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Campos configurables por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.sociodemographic_fields (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code          text NOT NULL,
  label         text NOT NULL,
  field_type    text NOT NULL CHECK (field_type IN (
    'text', 'textarea', 'number', 'date', 'select', 'boolean'
  )),
  options       jsonb NOT NULL DEFAULT '[]'::jsonb,
  help_text     text,
  is_required   boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 0,
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  CHECK (code ~ '^[a-z][a-z0-9_]{1,59}$'),
  CHECK (jsonb_typeof(options) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sociodemographic_fields_code
  ON hr.sociodemographic_fields (tenant_id, code)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sociodemographic_fields_tenant
  ON hr.sociodemographic_fields (tenant_id, is_active, sort_order)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Perfil sociodemográfico por colaborador
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.employee_sociodemographic_profiles (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id   uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  data          jsonb NOT NULL DEFAULT '{}'::jsonb,
  shirt_size    text,
  pants_size    text,
  boot_size     text,
  completed_at  timestamptz,
  updated_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id),
  CHECK (jsonb_typeof(data) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_sociodemographic_profiles_tenant
  ON hr.employee_sociodemographic_profiles (tenant_id);

-- ---------------------------------------------------------------------------
-- 3. Catálogo de estabilidad laboral reforzada (Colombia)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.labor_stability_types (
  code                   text PRIMARY KEY,
  label                  text NOT NULL,
  description            text,
  legal_basis            text,
  default_duration_days  integer CHECK (default_duration_days IS NULL OR default_duration_days > 0),
  requires_support       boolean NOT NULL DEFAULT false,
  is_active              boolean NOT NULL DEFAULT true,
  sort_order             integer NOT NULL DEFAULT 0
);

INSERT INTO hr.labor_stability_types
  (code, label, description, legal_basis, default_duration_days, requires_support, sort_order)
VALUES
  ('embarazo', 'Embarazo', 'Trabajadora en estado de embarazo. Incluye fuero de maternidad.', 'Artículo 239 del Código Sustantivo del Trabajo; Ley 2114 de 2021.', 270, true, 10),
  ('lactancia', 'Lactancia materna', 'Periodo de lactancia y fuero derivado de la maternidad.', 'Artículo 239 del Código Sustantivo del Trabajo; Ley 2114 de 2021.', 180, true, 20),
  ('discapacidad', 'Discapacidad', 'Persona con discapacidad física, sensorial, intelectual o psicosocial.', 'Ley 361 de 1997; Ley 1618 de 2013; Ley 1996 de 2019.', NULL, true, 30),
  ('prepensionado', 'Pre-pensionado', 'Trabajador a quien le faltan tres años o menos para cumplir la edad de pensión.', 'Artículo 12 de la Ley 797 de 2003.', NULL, true, 40),
  ('enfermedad_laboral', 'Enfermedad laboral', 'Enfermedad diagnosticada como de origen laboral.', 'Ley 1562 de 2012; Decreto 1477 de 2014.', NULL, true, 50),
  ('enfermedad_catastrofica', 'Enfermedad catastrófica o ruinosa', 'Enfermedad de alto costo o que compromete la vida.', 'Ley 1384 de 2010; Ley 1438 de 2011.', NULL, true, 60),
  ('cancer', 'Cáncer', 'Persona con diagnóstico de cáncer y protección reforzada.', 'Ley 1384 de 2010; Ley 1388 de 2010.', NULL, true, 70),
  ('vih', 'VIH / SIDA', 'Persona con diagnóstico de VIH o SIDA.', 'Ley 972 de 2005; Ley 599 de 2000.', NULL, true, 80),
  ('renal', 'Enfermedad renal crónica', 'Persona con enfermedad renal crónica.', 'Ley 1392 de 2010; Resolución 2463 de 2014.', NULL, true, 90),
  ('fuero_sindical', 'Fuero sindical', 'Trabajador con fuero sindical vigente.', 'Artículos 405 a 411 del Código Sustantivo del Trabajo.', NULL, true, 100),
  ('victima_conflicto', 'Víctima del conflicto armado', 'Persona reconocida como víctima del conflicto armado.', 'Ley 1448 de 2011; Ley 2078 de 2021.', NULL, true, 110),
  ('violencia_genero', 'Violencia de género', 'Mujer víctima de violencia de género.', 'Ley 1257 de 2008; Ley 1761 de 2015.', NULL, true, 120),
  ('otro', 'Otro caso de estabilidad laboral reforzada', 'Otro evento que requiera protección laboral reforzada.', 'Normatividad aplicable según el caso.', NULL, false, 130)
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Casos reportados de estabilidad laboral
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.labor_stability_cases (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id               uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  case_type                 text NOT NULL REFERENCES hr.labor_stability_types(code),
  title                     text,
  description               text,
  start_date                date NOT NULL DEFAULT current_date,
  expected_end_date         date,
  protection_start_date     date,
  protection_end_date       date,
  pregnancy_due_date        date,
  pension_expected_date     date,
  disability_type           text,
  disability_percentage     numeric(5,2)
                            CHECK (disability_percentage IS NULL OR disability_percentage BETWEEN 0 AND 100),
  status                    text NOT NULL DEFAULT 'reported' CHECK (status IN (
    'reported', 'under_review', 'protected', 'closed', 'rejected'
  )),
  support_document_path     text,
  support_document_name     text,
  support_document_mime     text,
  support_document_size     bigint CHECK (support_document_size IS NULL OR support_document_size >= 0),
  reported_by               uuid REFERENCES auth.users(id),
  reviewed_by               uuid REFERENCES auth.users(id),
  reviewed_at               timestamptz,
  review_notes              text,
  metadata                  jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  deleted_at                timestamptz,
  CHECK (jsonb_typeof(metadata) = 'object'),
  CHECK (expected_end_date IS NULL OR expected_end_date >= start_date),
  CHECK (protection_end_date IS NULL OR protection_start_date IS NULL
         OR protection_end_date >= protection_start_date)
);

CREATE INDEX IF NOT EXISTS idx_labor_stability_cases_tenant
  ON hr.labor_stability_cases (tenant_id, status, case_type)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_labor_stability_cases_employee
  ON hr.labor_stability_cases (tenant_id, employee_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 5. RLS y permisos
-- ---------------------------------------------------------------------------
ALTER TABLE hr.sociodemographic_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employee_sociodemographic_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.labor_stability_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sociodemographic_fields_read ON hr.sociodemographic_fields;
CREATE POLICY sociodemographic_fields_read ON hr.sociodemographic_fields
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.current_employee_id() IS NOT NULL
    )
  );

DROP POLICY IF EXISTS sociodemographic_fields_write ON hr.sociodemographic_fields;
CREATE POLICY sociodemographic_fields_write ON hr.sociodemographic_fields
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS sociodemographic_profiles_read ON hr.employee_sociodemographic_profiles;
CREATE POLICY sociodemographic_profiles_read ON hr.employee_sociodemographic_profiles
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS sociodemographic_profiles_write ON hr.employee_sociodemographic_profiles;
CREATE POLICY sociodemographic_profiles_write ON hr.employee_sociodemographic_profiles
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR employee_id = app.current_employee_id()
    )
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS labor_stability_cases_read ON hr.labor_stability_cases;
CREATE POLICY labor_stability_cases_read ON hr.labor_stability_cases
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS labor_stability_cases_insert ON hr.labor_stability_cases;
CREATE POLICY labor_stability_cases_insert ON hr.labor_stability_cases
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS labor_stability_cases_update ON hr.labor_stability_cases;
CREATE POLICY labor_stability_cases_update ON hr.labor_stability_cases
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS labor_stability_cases_delete ON hr.labor_stability_cases;
CREATE POLICY labor_stability_cases_delete ON hr.labor_stability_cases
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
  );

-- El colaborador puede actualizar sus datos personales desde “Mi perfil”.
DROP POLICY IF EXISTS employees_self_update ON hr.employees;
CREATE POLICY employees_self_update ON hr.employees
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON hr.sociodemographic_fields TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON hr.employee_sociodemographic_profiles TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON hr.labor_stability_cases TO app_backend;
GRANT SELECT ON hr.labor_stability_types TO app_backend;

-- ---------------------------------------------------------------------------
-- 6. Triggers
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_sociodemographic_fields_touch ON hr.sociodemographic_fields;
CREATE TRIGGER trg_sociodemographic_fields_touch
  BEFORE UPDATE ON hr.sociodemographic_fields
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sociodemographic_profiles_touch ON hr.employee_sociodemographic_profiles;
CREATE TRIGGER trg_sociodemographic_profiles_touch
  BEFORE UPDATE ON hr.employee_sociodemographic_profiles
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_labor_stability_cases_touch ON hr.labor_stability_cases;
CREATE TRIGGER trg_labor_stability_cases_touch
  BEFORE UPDATE ON hr.labor_stability_cases
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sociodemographic_fields_audit ON hr.sociodemographic_fields;
CREATE TRIGGER trg_sociodemographic_fields_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.sociodemographic_fields
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_sociodemographic_profiles_audit ON hr.employee_sociodemographic_profiles;
CREATE TRIGGER trg_sociodemographic_profiles_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.employee_sociodemographic_profiles
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_labor_stability_cases_audit ON hr.labor_stability_cases;
CREATE TRIGGER trg_labor_stability_cases_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.labor_stability_cases
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- ---------------------------------------------------------------------------
-- 7. Campos por defecto por empresa
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.seed_sociodemographic_fields(p_tenant_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO hr.sociodemographic_fields
    (tenant_id, code, label, field_type, options, help_text, is_required, sort_order)
  SELECT p_tenant_id, v.code, v.label, v.field_type, v.options, v.help_text,
         v.is_required, v.sort_order
    FROM (VALUES
      ('marital_status', 'Estado civil', 'select',
       '["soltero","casado","union_libre","separado","viudo"]'::jsonb,
       'Selecciona tu estado civil actual.', true, 10),
      ('education_level', 'Nivel educativo', 'select',
       '["ninguno","primaria","secundaria","tecnico","tecnologo","universitario","posgrado"]'::jsonb,
       'Último nivel educativo certificado.', true, 20),
      ('stratum', 'Estrato socioeconómico', 'number',
       '[]'::jsonb, 'Estrato del lugar de residencia (1 a 6).', true, 30),
      ('ethnicity', 'Pertenencia étnica', 'select',
       '["mestizo","indigena","afrocolombiano","raizal","palenquero","rom","ninguno"]'::jsonb,
       'Si aplica, selecciona la comunidad a la que perteneces.', false, 40),
      ('disability', '¿Tienes alguna discapacidad?', 'boolean',
       '[]'::jsonb, 'Esta información permite ajustes razonables y protección reforzada.', true, 50),
      ('disability_type', 'Tipo de discapacidad', 'select',
       '["fisica","visual","auditiva","intelectual","psicosocial","multiple","otra"]'::jsonb,
       'Solo si reportaste una discapacidad.', false, 60),
      ('dependents_count', 'Personas a cargo', 'number',
       '[]'::jsonb, 'Número de personas que dependen económicamente de ti.', false, 70),
      ('housing_type', 'Tipo de vivienda', 'select',
       '["propia","arriendo","familiar","otra"]'::jsonb,
       'Tipo de vivienda donde resides.', false, 80),
      ('blood_type', 'Tipo de sangre', 'select',
       '["O+","O-","A+","A-","B+","B-","AB+","AB-"]'::jsonb,
       'Dato útil para emergencias.', false, 90),
      ('allergies', 'Alergias o condiciones de salud relevantes', 'textarea',
       '[]'::jsonb, 'Medicamentos, alimentos u otras alergias.', false, 100)
    ) AS v(code, label, field_type, options, help_text, is_required, sort_order)
   WHERE NOT EXISTS (
     SELECT 1 FROM hr.sociodemographic_fields f
      WHERE f.tenant_id = p_tenant_id
        AND f.code = v.code
        AND f.deleted_at IS NULL
   );
$$;

CREATE OR REPLACE FUNCTION app.on_tenant_sociodemographic_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.seed_sociodemographic_fields(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_sociodemographic_fields ON core.tenants;
CREATE TRIGGER trg_tenant_sociodemographic_fields
  AFTER INSERT ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.on_tenant_sociodemographic_fields();

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM core.tenants LOOP
    PERFORM app.seed_sociodemographic_fields(r.id);
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION app.seed_sociodemographic_fields(uuid) TO app_backend;

-- ---------------------------------------------------------------------------
-- 8. Listado operativo de tallas para dotación / EPP
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.list_employee_sizes(
  p_search text DEFAULT NULL,
  p_site_id uuid DEFAULT NULL,
  p_area_id uuid DEFAULT NULL,
  p_position_id uuid DEFAULT NULL,
  p_gender text DEFAULT NULL
)
RETURNS TABLE (
  employee_id uuid,
  employee_name text,
  document_number text,
  gender text,
  position_name text,
  area_name text,
  site_name text,
  shirt_size text,
  pants_size text,
  boot_size text,
  sizes_complete boolean
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT e.id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         e.document_number,
         e.gender,
         p.name AS position_name,
         a.name AS area_name,
         s.name AS site_name,
         sp.shirt_size,
         sp.pants_size,
         sp.boot_size,
         (sp.shirt_size IS NOT NULL
          AND sp.pants_size IS NOT NULL
          AND sp.boot_size IS NOT NULL) AS sizes_complete
    FROM hr.employees e
    JOIN core.sites s ON s.id = e.site_id
    LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
    LEFT JOIN core.positions p ON p.id = e.position_id AND p.deleted_at IS NULL
    LEFT JOIN hr.employee_sociodemographic_profiles sp
      ON sp.employee_id = e.id AND sp.tenant_id = e.tenant_id
   WHERE e.tenant_id = app.current_tenant_id()
     AND e.deleted_at IS NULL
     AND e.employment_status NOT IN ('terminated', 'inactive')
     AND (
       app.has_permission('employee.read')
       OR app.has_permission('sst.read')
     )
     AND (p_site_id IS NULL OR e.site_id = p_site_id)
     AND (p_area_id IS NULL OR e.area_id = p_area_id)
     AND (p_position_id IS NULL OR e.position_id = p_position_id)
     AND (p_gender IS NULL OR e.gender = p_gender)
     AND (
       p_search IS NULL
       OR btrim(p_search) = ''
       OR e.first_name ILIKE '%' || btrim(p_search) || '%'
       OR coalesce(e.last_name, '') ILIKE '%' || btrim(p_search) || '%'
       OR e.document_number ILIKE '%' || btrim(p_search) || '%'
     )
   ORDER BY e.first_name, e.last_name;
$$;

GRANT EXECUTE ON FUNCTION app.list_employee_sizes(text, uuid, uuid, uuid, text) TO app_backend;

COMMIT;
