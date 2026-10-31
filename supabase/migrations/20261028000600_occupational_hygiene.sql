-- Módulo SST: higiene ocupacional, caracterización de áreas, evidencia,
-- mediciones ambientales, dosimetría y alertas normativas.

DO $$ BEGIN
  CREATE TYPE app.hygiene_factor AS ENUM ('illumination', 'noise', 'temperature');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.hygiene_result AS ENUM ('compliant', 'warning', 'exceeded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.hygiene_alert_severity AS ENUM ('warning', 'critical');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.hygiene_alert_status AS ENUM ('open', 'acknowledged', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.hygiene_evidence_kind AS ENUM ('photo', 'inspection', 'report', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.characterization_status AS ENUM ('pending', 'characterized', 'requires_review');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- Caracterización de áreas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.area_characterizations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  area_id               uuid NOT NULL REFERENCES core.areas(id) ON DELETE CASCADE,
  is_radiation_area     boolean NOT NULL DEFAULT false,
  process_description   text,
  worker_count          integer CHECK (worker_count IS NULL OR worker_count >= 0),
  work_schedule         text,
  hazards               text,
  last_inspection_at    date,
  status                app.characterization_status NOT NULL DEFAULT 'pending',
  created_by            uuid REFERENCES auth.users(id),
  updated_by            uuid REFERENCES auth.users(id),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_area_characterizations_area
  ON sst.area_characterizations(tenant_id, area_id)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_area_characterizations_tenant
  ON sst.area_characterizations(tenant_id)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Repositorio multimedia de áreas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.area_evidence (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  area_id        uuid NOT NULL REFERENCES core.areas(id) ON DELETE CASCADE,
  kind           app.hygiene_evidence_kind NOT NULL DEFAULT 'photo',
  title          text NOT NULL,
  description    text,
  file_path      text NOT NULL,
  file_name      text NOT NULL,
  mime_type      text NOT NULL,
  size_bytes     bigint CHECK (size_bytes IS NULL OR size_bytes >= 0),
  captured_at    date NOT NULL DEFAULT current_date,
  uploaded_by    uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  CONSTRAINT area_evidence_title_not_blank CHECK (length(btrim(title)) >= 2)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_area_evidence_path
  ON sst.area_evidence(tenant_id, file_path)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_area_evidence_area
  ON sst.area_evidence(tenant_id, area_id, captured_at DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Mediciones ambientales
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.environmental_measurements (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  area_id            uuid NOT NULL REFERENCES core.areas(id) ON DELETE CASCADE,
  factor             app.hygiene_factor NOT NULL,
  value              numeric(10,3) NOT NULL,
  unit               text NOT NULL,
  measured_at        date NOT NULL DEFAULT current_date,
  measurement_point  text,
  instrument         text,
  method             text,
  duration_minutes   integer CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  conditions         text,
  limits             jsonb NOT NULL DEFAULT '{}'::jsonb,
  result             app.hygiene_result NOT NULL,
  evidence_path      text,
  notes              text,
  created_by         uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);

CREATE INDEX IF NOT EXISTS idx_env_measurements_tenant
  ON sst.environmental_measurements(tenant_id, measured_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_env_measurements_area_factor
  ON sst.environmental_measurements(tenant_id, area_id, factor, measured_at DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Dosimetría individual (radiaciones ionizantes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.dosimetry_records (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  area_id                 uuid NOT NULL REFERENCES core.areas(id) ON DELETE CASCADE,
  employee_id             uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  year                    integer NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month                   integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  dose_msv                numeric(10,3) NOT NULL CHECK (dose_msv >= 0),
  annual_accumulated_msv  numeric(10,3) NOT NULL CHECK (annual_accumulated_msv >= 0),
  limits                  jsonb NOT NULL DEFAULT '{}'::jsonb,
  result                  app.hygiene_result NOT NULL,
  measured_at             date NOT NULL DEFAULT current_date,
  provider                text,
  document_path           text,
  notes                   text,
  created_by              uuid REFERENCES auth.users(id),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  deleted_at              timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dosimetry_employee_month
  ON sst.dosimetry_records(tenant_id, employee_id, year, month)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_dosimetry_tenant_year
  ON sst.dosimetry_records(tenant_id, year, month)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_dosimetry_area_year
  ON sst.dosimetry_records(tenant_id, area_id, year, month)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- Alertas y protocolos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.hygiene_alerts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  source_type        text NOT NULL CHECK (source_type IN ('environmental_measurement','dosimetry')),
  source_id          uuid NOT NULL,
  area_id            uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  employee_id        uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  factor             text NOT NULL CHECK (factor IN ('illumination','noise','temperature','radiation')),
  severity           app.hygiene_alert_severity NOT NULL,
  title              text NOT NULL,
  message            text NOT NULL,
  protocol           text NOT NULL,
  measured_value     numeric(10,3),
  limit_value        numeric(10,3),
  status             app.hygiene_alert_status NOT NULL DEFAULT 'open',
  corrective_action  text,
  acknowledged_at    timestamptz,
  acknowledged_by    uuid REFERENCES auth.users(id),
  closed_at          timestamptz,
  closed_by          uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_hygiene_alerts_source
  ON sst.hygiene_alerts(source_type, source_id)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_hygiene_alerts_tenant_status
  ON sst.hygiene_alerts(tenant_id, status, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_hygiene_alerts_area
  ON sst.hygiene_alerts(tenant_id, area_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE sst.area_characterizations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.area_evidence             ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.environmental_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.dosimetry_records         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.hygiene_alerts            ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS area_characterizations_select ON sst.area_characterizations;
CREATE POLICY area_characterizations_select ON sst.area_characterizations
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
DROP POLICY IF EXISTS area_characterizations_insert ON sst.area_characterizations;
CREATE POLICY area_characterizations_insert ON sst.area_characterizations
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS area_characterizations_update ON sst.area_characterizations;
CREATE POLICY area_characterizations_update ON sst.area_characterizations
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS area_characterizations_platform ON sst.area_characterizations;
CREATE POLICY area_characterizations_platform ON sst.area_characterizations
  FOR ALL USING (app.is_platform_admin());

DROP POLICY IF EXISTS area_evidence_select ON sst.area_evidence;
CREATE POLICY area_evidence_select ON sst.area_evidence
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
DROP POLICY IF EXISTS area_evidence_insert ON sst.area_evidence;
CREATE POLICY area_evidence_insert ON sst.area_evidence
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS area_evidence_update ON sst.area_evidence;
CREATE POLICY area_evidence_update ON sst.area_evidence
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS area_evidence_platform ON sst.area_evidence;
CREATE POLICY area_evidence_platform ON sst.area_evidence
  FOR ALL USING (app.is_platform_admin());

DROP POLICY IF EXISTS env_measurements_select ON sst.environmental_measurements;
CREATE POLICY env_measurements_select ON sst.environmental_measurements
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
DROP POLICY IF EXISTS env_measurements_insert ON sst.environmental_measurements;
CREATE POLICY env_measurements_insert ON sst.environmental_measurements
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS env_measurements_update ON sst.environmental_measurements;
CREATE POLICY env_measurements_update ON sst.environmental_measurements
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS env_measurements_platform ON sst.environmental_measurements;
CREATE POLICY env_measurements_platform ON sst.environmental_measurements
  FOR ALL USING (app.is_platform_admin());

DROP POLICY IF EXISTS dosimetry_select ON sst.dosimetry_records;
CREATE POLICY dosimetry_select ON sst.dosimetry_records
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
DROP POLICY IF EXISTS dosimetry_insert ON sst.dosimetry_records;
CREATE POLICY dosimetry_insert ON sst.dosimetry_records
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS dosimetry_update ON sst.dosimetry_records;
CREATE POLICY dosimetry_update ON sst.dosimetry_records
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS dosimetry_platform ON sst.dosimetry_records;
CREATE POLICY dosimetry_platform ON sst.dosimetry_records
  FOR ALL USING (app.is_platform_admin());

DROP POLICY IF EXISTS hygiene_alerts_select ON sst.hygiene_alerts;
CREATE POLICY hygiene_alerts_select ON sst.hygiene_alerts
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
DROP POLICY IF EXISTS hygiene_alerts_insert ON sst.hygiene_alerts;
CREATE POLICY hygiene_alerts_insert ON sst.hygiene_alerts
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS hygiene_alerts_update ON sst.hygiene_alerts;
CREATE POLICY hygiene_alerts_update ON sst.hygiene_alerts
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );
DROP POLICY IF EXISTS hygiene_alerts_platform ON sst.hygiene_alerts;
CREATE POLICY hygiene_alerts_platform ON sst.hygiene_alerts
  FOR ALL USING (app.is_platform_admin());

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_area_characterizations_updated_at') THEN
    CREATE TRIGGER trg_area_characterizations_updated_at
      BEFORE UPDATE ON sst.area_characterizations
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_area_evidence_updated_at') THEN
    CREATE TRIGGER trg_area_evidence_updated_at
      BEFORE UPDATE ON sst.area_evidence
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_env_measurements_updated_at') THEN
    CREATE TRIGGER trg_env_measurements_updated_at
      BEFORE UPDATE ON sst.environmental_measurements
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_dosimetry_updated_at') THEN
    CREATE TRIGGER trg_dosimetry_updated_at
      BEFORE UPDATE ON sst.dosimetry_records
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_hygiene_alerts_updated_at') THEN
    CREATE TRIGGER trg_hygiene_alerts_updated_at
      BEFORE UPDATE ON sst.hygiene_alerts
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
END $$;
