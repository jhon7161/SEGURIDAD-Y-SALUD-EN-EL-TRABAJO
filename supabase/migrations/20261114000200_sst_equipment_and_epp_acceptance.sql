-- ============================================================================
-- VAMOSTIO · Equipos, inspecciones, mantenimiento y aceptación de EPP
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Equipos e instalaciones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.equipment (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id             uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id             uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  name                text NOT NULL,
  code                text,
  category            text,
  brand               text,
  model               text,
  serial_number       text,
  location_detail     text,
  acquisition_date    date,
  useful_life_years   numeric(6,2),
  status              text NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active', 'in_maintenance', 'retired')),
  risk_level          text CHECK (risk_level IN ('bajo', 'medio', 'alto', 'muy_alto')),
  risk_factors        jsonb NOT NULL DEFAULT '[]'::jsonb,
  other_risks         text,
  technical_sheet_path text,
  technical_sheet_name text,
  notes               text,
  retired_at          date,
  retirement_reason   text,
  created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sst_equipment_tenant
  ON sst.equipment (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_site
  ON sst.equipment (tenant_id, site_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_area
  ON sst.equipment (tenant_id, area_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_status
  ON sst.equipment (tenant_id, status) WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Eventos: inspecciones, mantenimientos, traslados y baja
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.equipment_events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  equipment_id     uuid NOT NULL REFERENCES sst.equipment(id) ON DELETE CASCADE,
  kind             text NOT NULL
                   CHECK (kind IN ('inspection', 'maintenance', 'movement', 'retirement')),
  event_date       date NOT NULL DEFAULT current_date,
  next_date        date,
  result           text CHECK (result IN ('ok', 'with_findings', 'critical', 'not_applicable')),
  inspector_name   text,
  provider         text,
  cost             numeric(14,2),
  findings         text,
  actions          text,
  from_site_id     uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  from_area_id     uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  to_site_id       uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  to_area_id       uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  evidence_path    text,
  evidence_name    text,
  metadata         jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sst_equipment_events_tenant
  ON sst.equipment_events (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_events_equipment
  ON sst.equipment_events (tenant_id, equipment_id, event_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_events_kind
  ON sst.equipment_events (tenant_id, kind, event_date DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. RLS y permisos
-- ---------------------------------------------------------------------------
ALTER TABLE sst.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.equipment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS equipment_read ON sst.equipment;
CREATE POLICY equipment_read ON sst.equipment
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS equipment_write ON sst.equipment;
CREATE POLICY equipment_write ON sst.equipment
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS equipment_events_read ON sst.equipment_events;
CREATE POLICY equipment_events_read ON sst.equipment_events
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS equipment_events_write ON sst.equipment_events;
CREATE POLICY equipment_events_write ON sst.equipment_events
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.equipment TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.equipment_events TO app_backend;

DROP TRIGGER IF EXISTS trg_sst_equipment_touch ON sst.equipment;
CREATE TRIGGER trg_sst_equipment_touch
  BEFORE UPDATE ON sst.equipment
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sst_equipment_events_touch ON sst.equipment_events;
CREATE TRIGGER trg_sst_equipment_events_touch
  BEFORE UPDATE ON sst.equipment_events
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

COMMENT ON TABLE sst.equipment IS
  'Equipos, maquinaria e instalaciones con ficha técnica, riesgos y ubicación.';
COMMENT ON TABLE sst.equipment_events IS
  'Inspecciones, mantenimientos, traslados y bajas de equipos.';

-- ---------------------------------------------------------------------------
-- 4. Aceptación del trabajador en la entrega de EPP
-- ---------------------------------------------------------------------------
ALTER TABLE sst.epp_deliveries
  ADD COLUMN IF NOT EXISTS worker_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS worker_accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS worker_acceptance_method text
    CHECK (worker_acceptance_method IS NULL OR worker_acceptance_method IN ('password', 'biometric', 'sst_assisted')),
  ADD COLUMN IF NOT EXISTS worker_acceptance_reference text;

COMMENT ON COLUMN sst.epp_deliveries.worker_accepted_at IS
  'Fecha y hora en que el trabajador aceptó la entrega en el teléfono de SST.';
COMMENT ON COLUMN sst.epp_deliveries.worker_acceptance_method IS
  'password: credenciales del trabajador; biometric: huella; sst_assisted: confirmación asistida.';

COMMIT;
