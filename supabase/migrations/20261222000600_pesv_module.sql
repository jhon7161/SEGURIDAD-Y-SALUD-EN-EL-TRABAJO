-- ============================================================================
-- VAMOSTIO · Módulo PESV completo y habilitación por empresa
-- - Feature flag por empresa (core.tenant_features) con PESV solo para demo.
-- - Esquema pesv: plan, actividades, conductores, licencias, vehículos,
--   documentos, mantenimientos, inspecciones, rutas, asignaciones, viajes,
--   capacitaciones y siniestros viales.
-- - RLS por empresa + feature flag + permisos (sst.read / pesv.manage / sst.manage).
-- - Datos demo para visualizar el módulo en demo-integral.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Feature flags por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS core.tenant_features (
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  feature_code text NOT NULL,
  enabled      boolean NOT NULL DEFAULT false,
  enabled_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  enabled_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, feature_code),
  CHECK (feature_code ~ '^[a-z0-9_]+$')
);

DROP TRIGGER IF EXISTS trg_tenant_features_touch ON core.tenant_features;
CREATE TRIGGER trg_tenant_features_touch
  BEFORE UPDATE ON core.tenant_features
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

ALTER TABLE core.tenant_features ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_features_select ON core.tenant_features;
CREATE POLICY tenant_features_select ON core.tenant_features
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS tenant_features_platform_write ON core.tenant_features;
CREATE POLICY tenant_features_platform_write ON core.tenant_features
  FOR ALL USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE OR REPLACE FUNCTION app.tenant_feature_enabled(p_feature_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM core.tenant_features f
     WHERE f.tenant_id = app.current_tenant_id()
       AND f.feature_code = p_feature_code
       AND f.enabled = true
  );
$$;

CREATE OR REPLACE FUNCTION app.pesv_can_read()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    app.tenant_feature_enabled('pesv')
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('pesv.manage')
      OR app.has_permission('sst.manage')
    );
$$;

CREATE OR REPLACE FUNCTION app.pesv_can_manage()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    app.tenant_feature_enabled('pesv')
    AND app.tenant_write_allowed(app.current_tenant_id())
    AND (
      app.has_permission('pesv.manage')
      OR app.has_permission('sst.manage')
    );
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON core.tenant_features TO app_backend;
GRANT EXECUTE ON FUNCTION app.tenant_feature_enabled(text) TO app_backend;
GRANT EXECUTE ON FUNCTION app.pesv_can_read() TO app_backend;
GRANT EXECUTE ON FUNCTION app.pesv_can_manage() TO app_backend;

-- La empresa demo queda habilitada; las demás empresas no tienen PESV hasta
-- que el superadministrador lo active desde /plataforma.
INSERT INTO core.tenant_features (tenant_id, feature_code, enabled, enabled_at)
SELECT id, 'pesv', true, now()
  FROM core.tenants
 WHERE slug = 'demo-integral'
ON CONFLICT (tenant_id, feature_code) DO UPDATE SET
  enabled = true,
  enabled_at = COALESCE(core.tenant_features.enabled_at, now()),
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 2. Esquema PESV
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS pesv;

CREATE TABLE IF NOT EXISTS pesv.plans (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year                     integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  title                    text NOT NULL DEFAULT 'Plan Estratégico de Seguridad Vial',
  status                   text NOT NULL DEFAULT 'draft'
                           CHECK (status IN ('draft','approved','in_progress','closed')),
  scope                    text,
  policy                   text,
  objectives               text,
  methodology              text DEFAULT 'Resolución 40595 de 2022',
  responsible_user_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  responsible_employee_id  uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  responsible_name         text,
  leader_name              text,
  budget_cop               numeric(14,2) NOT NULL DEFAULT 0 CHECK (budget_cop >= 0),
  start_date               date,
  end_date                 date,
  approved_at              date,
  approval_act_number      text,
  evidence_path            text,
  evidence_name            text,
  notes                    text,
  created_by               uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by               uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);

CREATE TABLE IF NOT EXISTS pesv.plan_activities (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  plan_id                 uuid NOT NULL REFERENCES pesv.plans(id) ON DELETE CASCADE,
  component               text NOT NULL DEFAULT 'general'
                          CHECK (component IN ('diagnostico','planeacion','implementacion','seguimiento','evaluacion','general')),
  title                   text NOT NULL,
  description             text,
  responsible_user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  responsible_employee_id uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  responsible_name        text,
  due_date                date,
  budget_cop              numeric(14,2) NOT NULL DEFAULT 0 CHECK (budget_cop >= 0),
  status                  text NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','in_progress','done','cancelled')),
  progress                integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  evidence_path           text,
  evidence_name           text,
  notes                   text,
  created_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.drivers (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id              uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  full_name                text NOT NULL,
  document_type            text NOT NULL DEFAULT 'CC',
  document_number          text,
  phone                    text,
  email                    text,
  driver_type              text NOT NULL DEFAULT 'interno'
                           CHECK (driver_type IN ('interno','externo','contratista')),
  status                   text NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active','inactive','suspended')),
  license_number           text,
  license_categories       text[] NOT NULL DEFAULT '{}'::text[],
  license_issue_date       date,
  license_expiry_date      date,
  license_issuer           text,
  license_restrictions     text,
  license_file_path        text,
  license_file_name        text,
  medical_exam_date        date,
  medical_exam_expiry_date date,
  medical_concept          text,
  medical_restrictions     text,
  arl_affiliation          text,
  emergency_contact_name   text,
  emergency_contact_phone  text,
  notes                    text,
  created_by               uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by               uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.vehicles (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id                 uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  plate                   text NOT NULL,
  internal_code           text,
  vehicle_type            text NOT NULL DEFAULT 'camioneta',
  brand                   text,
  model                   text,
  model_year              integer CHECK (model_year IS NULL OR model_year BETWEEN 1950 AND 2100),
  color                   text,
  vin                     text,
  engine_number           text,
  ownership               text NOT NULL DEFAULT 'propio'
                          CHECK (ownership IN ('propio','leasing','arrendado','tercero')),
  status                  text NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active','maintenance','out_of_service','retired')),
  odometer_km             integer NOT NULL DEFAULT 0 CHECK (odometer_km >= 0),
  capacity                text,
  default_driver_id       uuid REFERENCES pesv.drivers(id) ON DELETE SET NULL,
  gps_provider            text,
  notes                   text,
  created_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, plate)
);

CREATE TABLE IF NOT EXISTS pesv.vehicle_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  vehicle_id    uuid NOT NULL REFERENCES pesv.vehicles(id) ON DELETE CASCADE,
  document_type text NOT NULL
                CHECK (document_type IN ('soat','tecnomecanica','seguro_todo_riesgo','seguro_responsabilidad_civil','tarjeta_circulacion','permiso_transporte','otro')),
  policy_number text,
  issuer_name   text,
  coverage      text,
  start_date    date,
  expiry_date   date NOT NULL,
  file_path     text,
  file_name     text,
  notes         text,
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.vehicle_maintenance (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  vehicle_id      uuid NOT NULL REFERENCES pesv.vehicles(id) ON DELETE CASCADE,
  maintenance_type text NOT NULL DEFAULT 'preventivo'
                  CHECK (maintenance_type IN ('preventivo','correctivo','inspeccion')),
  performed_date  date NOT NULL,
  odometer_km     integer CHECK (odometer_km IS NULL OR odometer_km >= 0),
  next_date       date,
  next_odometer_km integer CHECK (next_odometer_km IS NULL OR next_odometer_km >= 0),
  workshop        text,
  cost_cop        numeric(14,2) NOT NULL DEFAULT 0 CHECK (cost_cop >= 0),
  findings        text,
  actions         text,
  evidence_path   text,
  evidence_name   text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.vehicle_inspections (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  vehicle_id      uuid NOT NULL REFERENCES pesv.vehicles(id) ON DELETE CASCADE,
  driver_id       uuid REFERENCES pesv.drivers(id) ON DELETE SET NULL,
  inspection_date date NOT NULL DEFAULT CURRENT_DATE,
  inspection_type text NOT NULL DEFAULT 'preoperacional'
                  CHECK (inspection_type IN ('preoperacional','periodica','extraordinaria')),
  result          text NOT NULL DEFAULT 'approved'
                  CHECK (result IN ('approved','with_findings','rejected')),
  odometer_km     integer CHECK (odometer_km IS NULL OR odometer_km >= 0),
  checklist       jsonb NOT NULL DEFAULT '{}'::jsonb,
  findings        text,
  actions         text,
  evidence_path   text,
  evidence_name   text,
  inspected_by    text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.routes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code               text NOT NULL,
  name               text NOT NULL,
  origin             text NOT NULL,
  destination        text NOT NULL,
  route_type         text NOT NULL DEFAULT 'urbana'
                     CHECK (route_type IN ('urbana','regional','nacional','rural')),
  distance_km        numeric(8,2) CHECK (distance_km IS NULL OR distance_km >= 0),
  estimated_duration_min integer CHECK (estimated_duration_min IS NULL OR estimated_duration_min >= 0),
  risk_level         text NOT NULL DEFAULT 'medio'
                     CHECK (risk_level IN ('bajo','medio','alto','critico')),
  road_conditions    text,
  security_conditions text,
  speed_limits       text,
  rest_points        text,
  controls           text,
  emergency_contacts text,
  approval_status    text NOT NULL DEFAULT 'draft'
                     CHECK (approval_status IN ('draft','approved','suspended')),
  approved_at        date,
  approved_by        text,
  review_date        date,
  notes              text,
  created_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS pesv.route_assignments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  route_id      uuid NOT NULL REFERENCES pesv.routes(id) ON DELETE CASCADE,
  driver_id     uuid NOT NULL REFERENCES pesv.drivers(id) ON DELETE CASCADE,
  vehicle_id    uuid NOT NULL REFERENCES pesv.vehicles(id) ON DELETE CASCADE,
  schedule      text,
  valid_from    date,
  valid_until   date,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  notes         text,
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (route_id, driver_id, vehicle_id)
);

CREATE TABLE IF NOT EXISTS pesv.trips (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  route_id        uuid REFERENCES pesv.routes(id) ON DELETE SET NULL,
  vehicle_id      uuid NOT NULL REFERENCES pesv.vehicles(id) ON DELETE RESTRICT,
  driver_id       uuid NOT NULL REFERENCES pesv.drivers(id) ON DELETE RESTRICT,
  trip_date       date NOT NULL DEFAULT CURRENT_DATE,
  departure_time  time,
  arrival_time    time,
  origin          text,
  destination     text,
  passengers      integer NOT NULL DEFAULT 0 CHECK (passengers >= 0),
  cargo           text,
  initial_odometer integer CHECK (initial_odometer IS NULL OR initial_odometer >= 0),
  final_odometer  integer CHECK (final_odometer IS NULL OR final_odometer >= 0),
  checklist       jsonb NOT NULL DEFAULT '{}'::jsonb,
  status          text NOT NULL DEFAULT 'planned'
                  CHECK (status IN ('planned','in_progress','completed','cancelled')),
  incidents       text,
  notes           text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.trainings (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  title            text NOT NULL,
  topic            text,
  training_date    date NOT NULL,
  hours            numeric(5,2) NOT NULL DEFAULT 0 CHECK (hours >= 0),
  provider         text,
  modality         text NOT NULL DEFAULT 'presencial'
                   CHECK (modality IN ('presencial','virtual','mixta')),
  expiry_date      date,
  driver_ids       uuid[] NOT NULL DEFAULT '{}'::uuid[],
  certificate_path text,
  certificate_name text,
  notes            text,
  created_by       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pesv.road_incidents (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  vehicle_id          uuid REFERENCES pesv.vehicles(id) ON DELETE SET NULL,
  driver_id           uuid REFERENCES pesv.drivers(id) ON DELETE SET NULL,
  route_id            uuid REFERENCES pesv.routes(id) ON DELETE SET NULL,
  incident_date       date NOT NULL,
  incident_time       time,
  location            text,
  incident_type       text NOT NULL DEFAULT 'otro'
                      CHECK (incident_type IN ('colision','atropello','volcamiento','varada','otro')),
  severity            text NOT NULL DEFAULT 'leve' CHECK (severity IN ('leve','grave','mortal')),
  description         text,
  injuries_count      integer NOT NULL DEFAULT 0 CHECK (injuries_count >= 0),
  fatalities          integer NOT NULL DEFAULT 0 CHECK (fatalities >= 0),
  insurance_report_number text,
  atel_record_id      uuid REFERENCES sst.management_records(id) ON DELETE SET NULL,
  status              text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  actions             text,
  evidence_path       text,
  evidence_name       text,
  created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pesv_plans_tenant_year ON pesv.plans (tenant_id, year);
CREATE INDEX IF NOT EXISTS idx_pesv_plan_activities_plan ON pesv.plan_activities (plan_id, due_date);
CREATE INDEX IF NOT EXISTS idx_pesv_drivers_tenant_status ON pesv.drivers (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_pesv_drivers_license_expiry ON pesv.drivers (tenant_id, license_expiry_date);
CREATE INDEX IF NOT EXISTS idx_pesv_vehicles_tenant_status ON pesv.vehicles (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_pesv_vehicle_docs_vehicle ON pesv.vehicle_documents (vehicle_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_pesv_vehicle_maintenance_vehicle ON pesv.vehicle_maintenance (vehicle_id, performed_date DESC);
CREATE INDEX IF NOT EXISTS idx_pesv_vehicle_inspections_vehicle ON pesv.vehicle_inspections (vehicle_id, inspection_date DESC);
CREATE INDEX IF NOT EXISTS idx_pesv_routes_tenant ON pesv.routes (tenant_id, code);
CREATE INDEX IF NOT EXISTS idx_pesv_route_assignments_route ON pesv.route_assignments (route_id);
CREATE INDEX IF NOT EXISTS idx_pesv_trips_tenant_date ON pesv.trips (tenant_id, trip_date DESC);
CREATE INDEX IF NOT EXISTS idx_pesv_trainings_tenant_date ON pesv.trainings (tenant_id, training_date DESC);
CREATE INDEX IF NOT EXISTS idx_pesv_incidents_tenant_date ON pesv.road_incidents (tenant_id, incident_date DESC);

-- RLS + updated_at para todas las tablas PESV
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'plans','plan_activities','drivers','vehicles','vehicle_documents',
    'vehicle_maintenance','vehicle_inspections','routes','route_assignments',
    'trips','trainings','road_incidents'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE pesv.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON pesv.%I', 'pesv_' || t || '_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON pesv.%I FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.pesv_can_read())',
      'pesv_' || t || '_select', t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON pesv.%I', 'pesv_' || t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON pesv.%I FOR ALL USING (tenant_id = app.current_tenant_id() AND app.pesv_can_manage()) WITH CHECK (tenant_id = app.current_tenant_id() AND app.pesv_can_manage())',
      'pesv_' || t || '_write', t
    );

    EXECUTE format('DROP TRIGGER IF EXISTS %I ON pesv.%I', 'trg_' || t || '_touch', t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON pesv.%I FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at()',
      'trg_' || t || '_touch', t
    );
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA pesv TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pesv TO app_backend;

-- ---------------------------------------------------------------------------
-- 3. Datos demo para visualizar el módulo (solo empresa demo)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_tenant uuid;
  v_site uuid;
  v_plan uuid;
  v_driver_paola uuid;
  v_driver_diana uuid;
  v_driver_laura uuid;
  v_driver_camila uuid;
  v_vehicle_amb uuid;
  v_vehicle_cli uuid;
  v_vehicle_mot uuid;
  v_route_norte uuid;
  v_route_traslado uuid;
BEGIN
  SELECT id INTO v_tenant FROM core.tenants WHERE slug = 'demo-integral' LIMIT 1;
  IF v_tenant IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_site FROM core.sites
   WHERE tenant_id = v_tenant AND deleted_at IS NULL
   ORDER BY is_main DESC, created_at LIMIT 1;

  -- Plan PESV 2027 y actividades
  IF NOT EXISTS (SELECT 1 FROM pesv.plans WHERE tenant_id = v_tenant AND year = 2027) THEN
    INSERT INTO pesv.plans (
      tenant_id, year, title, status, scope, policy, objectives, methodology,
      responsible_name, leader_name, budget_cop, start_date, end_date,
      approved_at, approval_act_number, notes
    ) VALUES (
      v_tenant, 2027, 'PESV Clínica Demo Integral 2027', 'approved',
      'Desplazamiento de colaboradores, pacientes, ambulancias, vehículos institucionales y motocicletas en la sede principal y rutas urbanas.',
      'La empresa promueve una movilidad segura, previene siniestros viales y articula el PESV con el SG-SST y el Plan Anual de Trabajo.',
      'Reducir la siniestralidad vial, fortalecer la cultura de seguridad vial y garantizar conductores y vehículos habilitados durante 2027.',
      'Resolución 40595 de 2022 · Decreto 1252 de 2021',
      'Coordinación SST', 'Gerencia General', 18000000,
      '2027-01-01', '2027-12-31', '2026-12-15', 'ACTA-PESV-2026-01',
      'Plan demo para visualizar el módulo completo de seguridad vial.'
    ) RETURNING id INTO v_plan;

    INSERT INTO pesv.plan_activities (tenant_id, plan_id, component, title, description, responsible_name, due_date, budget_cop, status, progress) VALUES
      (v_tenant, v_plan, 'diagnostico', 'Diagnóstico de movilidad y caracterización vial', 'Actualizar caracterización de vehículos, conductores, rutas y siniestralidad.', 'Coordinación SST', '2027-02-28', 1500000, 'done', 100),
      (v_tenant, v_plan, 'planeacion', 'Actualizar matriz de peligros viales y rutas críticas', 'Revisar riesgos por trayecto, horarios, clima y seguridad vial.', 'Coordinación SST', '2027-04-30', 1200000, 'in_progress', 55),
      (v_tenant, v_plan, 'implementacion', 'Plan de capacitación en manejo defensivo', 'Capacitar a conductores en manejo defensivo, primeros auxilios y normativa vial.', 'Talento Humano', '2027-06-30', 4500000, 'pending', 0),
      (v_tenant, v_plan, 'implementacion', 'Campaña de cultura y prevención vial', 'Jornada de sensibilización sobre cinturón, velocidad, motociclistas y distracciones.', 'Coordinación SST', '2027-08-31', 2500000, 'pending', 0),
      (v_tenant, v_plan, 'seguimiento', 'Auditoría y evaluación de indicadores PESV', 'Evaluar siniestralidad, cumplimiento documental, mantenimientos y acciones de mejora.', 'Coordinación SST', '2027-11-30', 1800000, 'pending', 0);
  ELSE
    SELECT id INTO v_plan FROM pesv.plans WHERE tenant_id = v_tenant AND year = 2027;
  END IF;

  -- Conductores demo
  IF NOT EXISTS (SELECT 1 FROM pesv.drivers WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.drivers (
      tenant_id, employee_id, full_name, document_type, document_number, phone, email,
      driver_type, status, license_number, license_categories, license_issue_date,
      license_expiry_date, license_issuer, license_restrictions, medical_exam_date,
      medical_exam_expiry_date, medical_concept, arl_affiliation, notes
    ) VALUES (
      v_tenant,
      (SELECT id FROM hr.employees WHERE tenant_id = v_tenant AND email = 'empleado@demo-integral.com' AND deleted_at IS NULL LIMIT 1),
      'Paola Martínez', 'CC', '10101003', '+57 300 101 0003', 'empleado@demo-integral.com',
      'interno', 'active', 'LIC-10101003', ARRAY['B1','C1'], '2023-01-11',
      '2027-01-10', 'Secretaría de Movilidad', 'Uso de anteojos correctores',
      '2026-09-22', '2027-03-15', 'apto_con_restricciones', 'ARL Demo Integral', 'Conductora de ambulancia y vehículos institucionales.'
    ) RETURNING id INTO v_driver_paola;

    INSERT INTO pesv.drivers (
      tenant_id, employee_id, full_name, document_type, document_number, phone, email,
      driver_type, status, license_number, license_categories, license_issue_date,
      license_expiry_date, license_issuer, license_restrictions, medical_exam_date,
      medical_exam_expiry_date, medical_concept, arl_affiliation, notes
    ) VALUES (
      v_tenant,
      (SELECT id FROM hr.employees WHERE tenant_id = v_tenant AND email = 'sst.coordinador@demo-integral.com' AND deleted_at IS NULL LIMIT 1),
      'Diana Rojas', 'CC', '10101013', '+57 300 101 0013', 'sst.coordinador@demo-integral.com',
      'interno', 'active', 'LIC-10101013', ARRAY['B2','C1'], '2021-12-02',
      '2026-12-01', 'Secretaría de Movilidad', 'Sin restricciones',
      '2026-08-29', '2027-02-28', 'apto', 'ARL Demo Integral', 'Licencia vencida para demostración de alertas.'
    ) RETURNING id INTO v_driver_diana;

    INSERT INTO pesv.drivers (
      tenant_id, employee_id, full_name, document_type, document_number, phone, email,
      driver_type, status, license_number, license_categories, license_issue_date,
      license_expiry_date, license_issuer, license_restrictions, medical_exam_date,
      medical_exam_expiry_date, medical_concept, arl_affiliation, notes
    ) VALUES (
      v_tenant,
      (SELECT id FROM hr.employees WHERE tenant_id = v_tenant AND email = 'medico@demo-integral.com' AND deleted_at IS NULL LIMIT 1),
      'Laura García', 'CC', '10101004', '+57 300 101 0004', 'medico@demo-integral.com',
      'interno', 'active', 'LIC-10101004', ARRAY['B1'], '2024-05-21',
      '2028-05-20', 'Secretaría de Movilidad', 'Sin restricciones',
      '2026-09-30', '2027-06-30', 'apto', 'ARL Demo Integral', 'Médico de ambulancia.'
    ) RETURNING id INTO v_driver_laura;

    INSERT INTO pesv.drivers (
      tenant_id, employee_id, full_name, document_type, document_number, phone, email,
      driver_type, status, license_number, license_categories, license_issue_date,
      license_expiry_date, license_issuer, license_restrictions, medical_exam_date,
      medical_exam_expiry_date, medical_concept, arl_affiliation, notes
    ) VALUES (
      v_tenant,
      (SELECT id FROM hr.employees WHERE tenant_id = v_tenant AND email = 'laboratorio@demo-integral.com' AND deleted_at IS NULL LIMIT 1),
      'Camila Ramírez', 'CC', '10101005', '+57 300 101 0005', 'laboratorio@demo-integral.com',
      'interno', 'active', 'LIC-10101005', ARRAY['A2','B1'], '2024-08-16',
      '2028-08-15', 'Secretaría de Movilidad', 'Uso de casco y chaleco reflectivo',
      '2026-09-18', '2027-03-18', 'apto', 'ARL Demo Integral', 'Conductora de motocicleta para mensajería.'
    ) RETURNING id INTO v_driver_camila;
  ELSE
    SELECT id INTO v_driver_paola FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101003' LIMIT 1;
    SELECT id INTO v_driver_diana FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101013' LIMIT 1;
    SELECT id INTO v_driver_laura FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101004' LIMIT 1;
    SELECT id INTO v_driver_camila FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101005' LIMIT 1;
  END IF;

  -- Vehículos demo
  IF NOT EXISTS (SELECT 1 FROM pesv.vehicles WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.vehicles (
      tenant_id, site_id, plate, internal_code, vehicle_type, brand, model, model_year,
      color, vin, engine_number, ownership, status, odometer_km, capacity,
      default_driver_id, gps_provider, notes
    ) VALUES (
      v_tenant, v_site, 'AMB-101', 'VEH-001', 'ambulancia', 'Toyota', 'Hiace', 2024,
      'Blanco', 'VIN-DEMO-AMB101', 'MOT-DEMO-AMB101', 'propio', 'active', 48250,
      'Camilla, 2 acompañantes', v_driver_paola, 'GPS Demo', 'Ambulancia de traslado asistencial básico.'
    ) RETURNING id INTO v_vehicle_amb;

    INSERT INTO pesv.vehicles (
      tenant_id, site_id, plate, internal_code, vehicle_type, brand, model, model_year,
      color, vin, engine_number, ownership, status, odometer_km, capacity,
      default_driver_id, gps_provider, notes
    ) VALUES (
      v_tenant, v_site, 'CLI-202', 'VEH-002', 'camioneta', 'Renault', 'Duster', 2023,
      'Gris', 'VIN-DEMO-CLI202', 'MOT-DEMO-CLI202', 'leasing', 'active', 61300,
      '5 pasajeros', v_driver_diana, 'GPS Demo', 'Camioneta administrativa para visitas y traslados.'
    ) RETURNING id INTO v_vehicle_cli;

    INSERT INTO pesv.vehicles (
      tenant_id, site_id, plate, internal_code, vehicle_type, brand, model, model_year,
      color, vin, engine_number, ownership, status, odometer_km, capacity,
      default_driver_id, gps_provider, notes
    ) VALUES (
      v_tenant, v_site, 'MOT-303', 'VEH-003', 'motocicleta', 'Honda', 'CB 125F', 2022,
      'Rojo', 'VIN-DEMO-MOT303', 'MOT-DEMO-MOT303', 'propio', 'active', 18740,
      '1 conductor + maletín', v_driver_camila, NULL, 'Motocicleta para mensajería y diligencias.'
    ) RETURNING id INTO v_vehicle_mot;
  ELSE
    SELECT id INTO v_vehicle_amb FROM pesv.vehicles WHERE tenant_id = v_tenant AND plate = 'AMB-101' LIMIT 1;
    SELECT id INTO v_vehicle_cli FROM pesv.vehicles WHERE tenant_id = v_tenant AND plate = 'CLI-202' LIMIT 1;
    SELECT id INTO v_vehicle_mot FROM pesv.vehicles WHERE tenant_id = v_tenant AND plate = 'MOT-303' LIMIT 1;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.vehicle_documents WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.vehicle_documents (tenant_id, vehicle_id, document_type, policy_number, issuer_name, coverage, start_date, expiry_date, notes) VALUES
      (v_tenant, v_vehicle_amb, 'soat', 'SOAT-DEMO-AMB-2027', 'Aseguradora Demo', 'Responsabilidad civil', '2026-01-16', '2027-01-15', 'SOAT próximo a vencer.'),
      (v_tenant, v_vehicle_amb, 'tecnomecanica', 'RTM-DEMO-AMB-2027', 'CDA Demo', 'Revisión técnico-mecánica', '2026-02-11', '2027-02-10', NULL),
      (v_tenant, v_vehicle_amb, 'seguro_todo_riesgo', 'POL-AMB-2027', 'Aseguradora Demo', 'Todo riesgo y responsabilidad civil', '2026-04-01', '2027-03-31', NULL),
      (v_tenant, v_vehicle_cli, 'soat', 'SOAT-DEMO-CLI-2026', 'Aseguradora Demo', 'Responsabilidad civil', '2025-12-06', '2026-12-05', 'SOAT vencido para demostración de alertas.'),
      (v_tenant, v_vehicle_cli, 'tecnomecanica', 'RTM-DEMO-CLI-2027', 'CDA Demo', 'Revisión técnico-mecánica', '2026-04-21', '2027-04-20', NULL),
      (v_tenant, v_vehicle_cli, 'seguro_responsabilidad_civil', 'POL-CLI-2027', 'Aseguradora Demo', 'Responsabilidad civil', '2026-07-01', '2027-06-30', NULL),
      (v_tenant, v_vehicle_mot, 'soat', 'SOAT-DEMO-MOT-2027', 'Aseguradora Demo', 'Responsabilidad civil', '2026-07-02', '2027-07-01', NULL),
      (v_tenant, v_vehicle_mot, 'tecnomecanica', 'RTM-DEMO-MOT-2027', 'CDA Demo', 'Revisión técnico-mecánica', '2026-08-16', '2027-08-15', NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.vehicle_maintenance WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.vehicle_maintenance (tenant_id, vehicle_id, maintenance_type, performed_date, odometer_km, next_date, next_odometer_km, workshop, cost_cop, findings, actions) VALUES
      (v_tenant, v_vehicle_amb, 'preventivo', '2026-11-20', 47500, '2027-02-20', 52500, 'Taller Demo', 850000, 'Mantenimiento preventivo de 5.000 km.', 'Cambio de aceite, filtros, revisión de frenos y llantas.'),
      (v_tenant, v_vehicle_cli, 'preventivo', '2026-09-10', 60000, '2026-12-10', 65000, 'Taller Demo', 620000, 'Mantenimiento preventivo vencido para demostración.', 'Cambio de aceite y revisión general.'),
      (v_tenant, v_vehicle_mot, 'inspeccion', '2026-12-01', 18500, '2027-03-01', 20000, 'Taller Demo', 180000, 'Inspección de frenos y llantas.', 'Ajuste de frenos y cambio de llanta trasera.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.vehicle_inspections WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.vehicle_inspections (tenant_id, vehicle_id, driver_id, inspection_date, inspection_type, result, odometer_km, checklist, findings, actions, inspected_by) VALUES
      (v_tenant, v_vehicle_amb, v_driver_paola, '2026-12-20', 'preoperacional', 'approved', 48200,
       '{"documentos":true,"luces":true,"llantas":true,"frenos":true,"botiquin":true,"extintor":true,"kit_carretera":true}'::jsonb,
       'Vehículo en condiciones adecuadas.', 'Sin acciones pendientes.', 'Paola Martínez'),
      (v_tenant, v_vehicle_cli, v_driver_diana, '2026-12-18', 'preoperacional', 'with_findings', 61200,
       '{"documentos":false,"luces":true,"llantas":true,"frenos":true,"botiquin":true,"extintor":true,"kit_carretera":true}'::jsonb,
       'SOAT vencido y kit de carretera incompleto.', 'Renovar SOAT y reponer kit de carretera antes del próximo viaje.', 'Diana Rojas');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.routes WHERE tenant_id = v_tenant) THEN
    INSERT INTO pesv.routes (
      tenant_id, code, name, origin, destination, route_type, distance_km,
      estimated_duration_min, risk_level, road_conditions, security_conditions,
      speed_limits, rest_points, controls, emergency_contacts, approval_status,
      approved_at, approved_by, review_date, notes
    ) VALUES (
      v_tenant, 'RUTA-NORTE', 'Ruta urbana norte', 'Sede principal', 'Barrio Norte y clínicas aliadas',
      'urbana', 18.5, 55, 'medio', 'Vías pavimentadas con alto flujo vehicular en horas pico.',
      'Zonas de comercio y cruces peatonales.', 'Máx. 50 km/h urbana', 'Sede principal y parqueadero clínica aliada.',
      'Uso de cinturón, checklist preoperacional, GPS y reporte de novedades.', 'Línea 123 · ARL Demo · coordinación SST',
      'approved', '2026-12-15', 'Comité PESV', '2027-06-30', 'Ruta de ambulancias y vehículos administrativos.'
    ) RETURNING id INTO v_route_norte;

    INSERT INTO pesv.routes (
      tenant_id, code, name, origin, destination, route_type, distance_km,
      estimated_duration_min, risk_level, road_conditions, security_conditions,
      speed_limits, rest_points, controls, emergency_contacts, approval_status,
      approved_at, approved_by, review_date, notes
    ) VALUES (
      v_tenant, 'RUTA-REGIONAL', 'Traslado intermunicipal', 'Sede principal', 'Municipio vecino',
      'regional', 86.0, 120, 'alto', 'Carretera nacional con tramos de niebla y curva.',
      'Controles de velocidad y puntos de descanso.', 'Máx. 80 km/h carretera', 'Estación de servicio km 42',
      'Descanso cada 2 horas, revisión de documentación y comunicación con base.', 'Línea 123 · Policía de carreteras · ARL Demo',
      'approved', '2026-12-15', 'Comité PESV', '2027-03-31', 'Ruta sujeta a revisión semestral.'
    ) RETURNING id INTO v_route_traslado;

    INSERT INTO pesv.route_assignments (tenant_id, route_id, driver_id, vehicle_id, schedule, valid_from, valid_until, status, notes) VALUES
      (v_tenant, v_route_norte, v_driver_paola, v_vehicle_amb, 'Lunes a viernes 07:00-17:00', '2027-01-01', '2027-06-30', 'active', 'Ruta de ambulancia.'),
      (v_tenant, v_route_norte, v_driver_camila, v_vehicle_mot, 'Lunes a viernes 08:00-16:00', '2027-01-01', '2027-06-30', 'active', 'Mensajería urbana.'),
      (v_tenant, v_route_traslado, v_driver_laura, v_vehicle_amb, 'Programado según traslado', '2027-01-01', '2027-03-31', 'active', 'Traslado asistencial programado.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.trips WHERE tenant_id = v_tenant) THEN
    SELECT id INTO v_route_norte FROM pesv.routes WHERE tenant_id = v_tenant AND code = 'RUTA-NORTE' LIMIT 1;
    SELECT id INTO v_route_traslado FROM pesv.routes WHERE tenant_id = v_tenant AND code = 'RUTA-REGIONAL' LIMIT 1;
    INSERT INTO pesv.trips (tenant_id, route_id, vehicle_id, driver_id, trip_date, departure_time, arrival_time, origin, destination, passengers, cargo, initial_odometer, final_odometer, checklist, status, notes) VALUES
      (v_tenant, v_route_norte, v_vehicle_amb, v_driver_paola, '2027-01-05', '08:00', NULL, 'Sede principal', 'Clínica aliada norte', 2, 'Equipo médico', 48250, NULL, '{"documentos":true,"luces":true,"llantas":true,"frenos":true,"botiquin":true,"extintor":true,"kit_carretera":true}'::jsonb, 'planned', 'Traslado programado de paciente.'),
      (v_tenant, v_route_norte, v_vehicle_mot, v_driver_camila, '2026-12-20', '09:00', '10:05', 'Sede principal', 'Laboratorio clínico', 0, 'Muestras', 18700, 18740, '{"documentos":true,"luces":true,"llantas":true,"frenos":true,"botiquin":true,"extintor":false,"kit_carretera":false}'::jsonb, 'completed', 'Diligencia de mensajería.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pesv.trainings WHERE tenant_id = v_tenant) THEN
    SELECT id INTO v_driver_paola FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101003' LIMIT 1;
    SELECT id INTO v_driver_diana FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101013' LIMIT 1;
    SELECT id INTO v_driver_laura FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101004' LIMIT 1;
    SELECT id INTO v_driver_camila FROM pesv.drivers WHERE tenant_id = v_tenant AND document_number = '10101005' LIMIT 1;
    INSERT INTO pesv.trainings (tenant_id, title, topic, training_date, hours, provider, modality, expiry_date, driver_ids, notes) VALUES
      (v_tenant, 'Manejo defensivo y seguridad vial', 'Técnicas de conducción preventiva, distracciones y velocidad.', '2026-11-15', 8, 'Centro de formación vial Demo', 'presencial', '2027-11-15',
       ARRAY_REMOVE(ARRAY[v_driver_paola, v_driver_diana, v_driver_laura, v_driver_camila], NULL), 'Capacitación anual de conductores.'),
      (v_tenant, 'Primeros auxilios y respuesta a siniestros viales', 'Atención inicial, activación de rutas de emergencia y reporte.', '2027-02-10', 6, 'ARL Demo Integral', 'virtual', '2028-02-10',
       ARRAY_REMOVE(ARRAY[v_driver_paola, v_driver_laura], NULL), 'Capacitación programada 2027.');
  END IF;
END $$;

COMMIT;
