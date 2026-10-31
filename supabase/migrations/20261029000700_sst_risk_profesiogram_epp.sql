-- ============================================================================
-- VAMOSTIO · SST integral
-- GTC 45 · Profesiograma · EMO · EPP · Inventario · Compras · Presupuesto
-- Entrega de EPP con verificación biométrica y comprobante
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE sst.risk_factor AS ENUM (
    'biologico', 'fisico', 'quimico', 'psicosocial', 'biomecanico',
    'seguridad', 'fenomenos_naturales'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.risk_level AS ENUM (
    'aceptable', 'tolerable', 'moderado', 'importante', 'intolerable'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.control_type AS ENUM (
    'eliminacion', 'sustitucion', 'ingenieria', 'administrativo', 'epp'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.epp_category AS ENUM (
    'cabeza', 'visual', 'auditivo', 'respiratorio', 'manos', 'pies',
    'cuerpo', 'alturas', 'electrico', 'radiacion', 'otro'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.epp_state AS ENUM (
    'operativo', 'en_inspeccion', 'retirado', 'vencido'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.inspection_type AS ENUM (
    'visual', 'funcional', 'radiologica', 'electrica', 'calibracion'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.inspection_result AS ENUM (
    'aprobado', 'aprobado_con_observaciones', 'rechazado'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.purchase_status AS ENUM (
    'solicitado', 'cotizado', 'aprobado', 'comprado', 'en_bodega', 'cancelado'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.delivery_status AS ENUM (
    'borrador', 'completada', 'anulada'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.biometric_result AS ENUM (
    'coincide', 'no_coincide', 'fallback'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- El EMO existente admite reubicación como tipo de examen.
ALTER TYPE app.emo_type ADD VALUE IF NOT EXISTS 'reubicacion';

-- ---------------------------------------------------------------------------
-- 2. Catálogos globales GTC 45 y paraclínicos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.hazard_catalog (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  factor      sst.risk_factor NOT NULL,
  description text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.paraclinical_catalog (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text NOT NULL UNIQUE,
  name            text NOT NULL,
  category        text NOT NULL DEFAULT 'general',
  unit            text,
  reference_range text,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

INSERT INTO sst.hazard_catalog (code, name, factor, description) VALUES
  ('BIO-01', 'Virus', 'biologico', 'Exposición a virus en fluidos, aerosoles o superficies.'),
  ('BIO-02', 'Bacterias', 'biologico', 'Exposición a bacterias patógenas.'),
  ('BIO-03', 'Hongos', 'biologico', 'Exposición a esporas y hongos.'),
  ('BIO-04', 'Parásitos', 'biologico', 'Exposición a parásitos y vectores.'),
  ('BIO-05', 'Fluidos corporales', 'biologico', 'Contacto con sangre u otros fluidos.'),
  ('FIS-01', 'Ruido', 'fisico', 'Ruido continuo, intermitente o de impacto.'),
  ('FIS-02', 'Iluminación', 'fisico', 'Iluminación insuficiente o deslumbramiento.'),
  ('FIS-03', 'Temperatura extrema', 'fisico', 'Calor o frío fuera de rangos de confort.'),
  ('FIS-04', 'Vibración', 'fisico', 'Vibración mano-brazo o cuerpo completo.'),
  ('FIS-05', 'Radiaciones ionizantes', 'fisico', 'Rayos X, gamma u otras fuentes ionizantes.'),
  ('FIS-06', 'Radiaciones no ionizantes', 'fisico', 'UV, láser, microondas, campos electromagnéticos.'),
  ('FIS-07', 'Presión atmosférica', 'fisico', 'Trabajo en altitud o presión anormal.'),
  ('QUI-01', 'Polvos', 'quimico', 'Polvo respirable, sílice, harinas u otros.'),
  ('QUI-02', 'Vapores', 'quimico', 'Vapores orgánicos o inorgánicos.'),
  ('QUI-03', 'Gases', 'quimico', 'Gases tóxicos, inflamables o asfixiantes.'),
  ('QUI-04', 'Humos', 'quimico', 'Humos metálicos o de combustión.'),
  ('QUI-05', 'Nieblas', 'quimico', 'Aerosoles líquidos y nieblas.'),
  ('QUI-06', 'Sustancias corrosivas', 'quimico', 'Ácidos, bases y sustancias corrosivas.'),
  ('QUI-07', 'Sustancias carcinógenas', 'quimico', 'Agentes del grupo 1 IARC o toxicidad aguda.'),
  ('PSI-01', 'Carga mental', 'psicosocial', 'Demandas cognitivas y ritmo de trabajo.'),
  ('PSI-02', 'Acoso laboral', 'psicosocial', 'Conductas de acoso o violencia en el trabajo.'),
  ('PSI-03', 'Turnos y jornadas', 'psicosocial', 'Trabajo nocturno, rotativo o prolongado.'),
  ('PSI-04', 'Relaciones interpersonales', 'psicosocial', 'Clima y relaciones en el trabajo.'),
  ('BIO-M01', 'Postura forzada', 'biomecanico', 'Posturas prolongadas o incómodas.'),
  ('BIO-M02', 'Movimientos repetitivos', 'biomecanico', 'Repetición de movimientos de alta frecuencia.'),
  ('BIO-M03', 'Manipulación manual de cargas', 'biomecanico', 'Levantamiento, empuje o arrastre de cargas.'),
  ('BIO-M04', 'Fuerza excesiva', 'biomecanico', 'Aplicación de fuerza por encima de la capacidad.'),
  ('SEG-01', 'Riesgo mecánico', 'seguridad', 'Atrapamiento, corte, impacto o proyección.'),
  ('SEG-02', 'Riesgo eléctrico', 'seguridad', 'Contacto con energía eléctrica.'),
  ('SEG-03', 'Riesgo locativo', 'seguridad', 'Caídas, superficies irregulares u obstáculos.'),
  ('SEG-04', 'Trabajo en alturas', 'seguridad', 'Trabajo a más de 1,50 m o riesgo de caída.'),
  ('SEG-05', 'Espacios confinados', 'seguridad', 'Entrada a espacios con ventilación limitada.'),
  ('SEG-06', 'Riesgo de tránsito', 'seguridad', 'Desplazamientos y operación de vehículos.'),
  ('SEG-07', 'Incendio y explosión', 'seguridad', 'Materiales inflamables o atmósferas explosivas.'),
  ('NAT-01', 'Sismo', 'fenomenos_naturales', 'Movimiento sísmico.'),
  ('NAT-02', 'Inundación', 'fenomenos_naturales', 'Inundación o crecida.'),
  ('NAT-03', 'Deslizamiento', 'fenomenos_naturales', 'Movimiento de tierra.'),
  ('NAT-04', 'Tormentas eléctricas', 'fenomenos_naturales', 'Descargas atmosféricas y vientos fuertes.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO sst.paraclinical_catalog (code, name, category) VALUES
  ('AUDIO', 'Audiometría', 'auditivo'),
  ('VISIO', 'Visiometría', 'visual'),
  ('ESPIRO', 'Espirometría', 'respiratorio'),
  ('CUADRO', 'Cuadro hemático', 'laboratorio'),
  ('GLICEMIA', 'Glicemia', 'laboratorio'),
  ('LIPIDOS', 'Perfil lipídico', 'laboratorio'),
  ('ORINA', 'Examen de orina', 'laboratorio'),
  ('ECO', 'Ecografía', 'imagenes'),
  ('EKG', 'Electrocardiograma', 'cardiovascular'),
  ('ESFUERZO', 'Prueba de esfuerzo', 'cardiovascular'),
  ('PSA', 'PSA', 'laboratorio'),
  ('CITOLOGIA', 'Citología', 'laboratorio'),
  ('OFTALMO', 'Optometría', 'visual'),
  ('PSICOSOCIAL', 'Evaluación psicosocial', 'psicosocial')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Matriz de riesgo por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.risk_matrix_levels (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  level           sst.risk_level NOT NULL,
  min_score       smallint NOT NULL CHECK (min_score BETWEEN 1 AND 25),
  max_score       smallint NOT NULL CHECK (max_score BETWEEN 1 AND 25),
  color           text NOT NULL,
  interpretation  text,
  requires_action boolean NOT NULL DEFAULT true,
  CHECK (min_score <= max_score),
  UNIQUE (tenant_id, level)
);

CREATE OR REPLACE FUNCTION app.seed_risk_matrix(p_tenant_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO sst.risk_matrix_levels
    (tenant_id, level, min_score, max_score, color, interpretation, requires_action)
  VALUES
    (p_tenant_id, 'aceptable', 1, 4, '#22c55e', 'Aceptable', false),
    (p_tenant_id, 'tolerable', 5, 9, '#eab308', 'Tolerable', false),
    (p_tenant_id, 'moderado', 10, 14, '#f97316', 'Moderado', true),
    (p_tenant_id, 'importante', 15, 19, '#ef4444', 'Importante', true),
    (p_tenant_id, 'intolerable', 20, 25, '#7f1d1d', 'Intolerable', true)
  ON CONFLICT (tenant_id, level) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION app.on_tenant_risk_matrix()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.seed_risk_matrix(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_risk_matrix ON core.tenants;
CREATE TRIGGER trg_tenant_risk_matrix
  AFTER INSERT ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.on_tenant_risk_matrix();

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM core.tenants WHERE deleted_at IS NULL LOOP
    PERFORM app.seed_risk_matrix(r.id);
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS sst.risk_assessments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id           uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  position_id       uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  hazard_id         uuid NOT NULL REFERENCES sst.hazard_catalog(id),
  process           text,
  task              text NOT NULL,
  exposure_route    text,
  workers_exposed   integer NOT NULL DEFAULT 1 CHECK (workers_exposed > 0),
  probability       smallint NOT NULL CHECK (probability BETWEEN 1 AND 5),
  consequence       smallint NOT NULL CHECK (consequence BETWEEN 1 AND 5),
  risk_score        integer GENERATED ALWAYS AS (probability * consequence) STORED,
  risk_level        sst.risk_level,
  existing_controls text,
  evaluation_date   date NOT NULL DEFAULT current_date,
  review_date       date,
  status            text NOT NULL DEFAULT 'activo'
                    CHECK (status IN ('borrador', 'activo', 'revisado', 'cerrado')),
  evaluated_by      uuid REFERENCES auth.users(id),
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CHECK (area_id IS NOT NULL OR position_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_risk_assessments_tenant
  ON sst.risk_assessments (tenant_id, risk_level) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_risk_assessments_area
  ON sst.risk_assessments (tenant_id, area_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_risk_assessments_position
  ON sst.risk_assessments (tenant_id, position_id) WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION sst.resolve_risk_level()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  SELECT level INTO NEW.risk_level
    FROM sst.risk_matrix_levels
   WHERE tenant_id = NEW.tenant_id
     AND NEW.risk_score BETWEEN min_score AND max_score
   LIMIT 1;

  IF NEW.risk_level IS NULL THEN
    RAISE EXCEPTION
      'No hay banda de riesgo configurada para el puntaje %', NEW.risk_score;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_risk_assessment_level ON sst.risk_assessments;
CREATE TRIGGER trg_risk_assessment_level
  BEFORE INSERT OR UPDATE OF probability, consequence
  ON sst.risk_assessments
  FOR EACH ROW EXECUTE FUNCTION sst.resolve_risk_level();

CREATE TABLE IF NOT EXISTS sst.risk_controls (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  risk_assessment_id uuid NOT NULL REFERENCES sst.risk_assessments(id) ON DELETE CASCADE,
  control_type       sst.control_type NOT NULL,
  description        text NOT NULL,
  hierarchy_order    smallint NOT NULL CHECK (hierarchy_order BETWEEN 1 AND 5),
  responsible        text,
  due_date           date,
  status             text NOT NULL DEFAULT 'pendiente'
                     CHECK (status IN ('pendiente', 'en_ejecucion', 'verificado', 'cerrado')),
  evidence_path      text,
  verified_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 4. Profesiograma y EMO
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.profesiograms (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  position_id    uuid NOT NULL REFERENCES core.positions(id) ON DELETE CASCADE,
  version        integer NOT NULL DEFAULT 1 CHECK (version > 0),
  effective_from date NOT NULL DEFAULT current_date,
  effective_to   date,
  status         text NOT NULL DEFAULT 'borrador'
                 CHECK (status IN ('borrador', 'vigente', 'retirado')),
  approved_by    uuid REFERENCES auth.users(id),
  approved_at    timestamptz,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid REFERENCES auth.users(id),
  updated_by     uuid REFERENCES auth.users(id),
  deleted_at     timestamptz,
  UNIQUE (tenant_id, position_id, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_profesiogram_active
  ON sst.profesiograms (tenant_id, position_id)
  WHERE status = 'vigente' AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.profesiogram_exams (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  profesiogram_id  uuid NOT NULL REFERENCES sst.profesiograms(id) ON DELETE CASCADE,
  exam_type        app.emo_type NOT NULL,
  frequency_months integer CHECK (frequency_months > 0),
  is_required      boolean NOT NULL DEFAULT true,
  notes            text,
  UNIQUE (profesiogram_id, exam_type)
);

CREATE TABLE IF NOT EXISTS sst.profesiogram_paraclinicals (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  profesiogram_exam_id uuid NOT NULL REFERENCES sst.profesiogram_exams(id) ON DELETE CASCADE,
  paraclinical_id      uuid NOT NULL REFERENCES sst.paraclinical_catalog(id),
  frequency_months     integer CHECK (frequency_months > 0),
  is_required          boolean NOT NULL DEFAULT true,
  notes                text,
  UNIQUE (profesiogram_exam_id, paraclinical_id)
);

CREATE TABLE IF NOT EXISTS sst.profesiogram_risks (
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  profesiogram_id    uuid NOT NULL REFERENCES sst.profesiograms(id) ON DELETE CASCADE,
  risk_assessment_id uuid NOT NULL REFERENCES sst.risk_assessments(id) ON DELETE CASCADE,
  notes              text,
  PRIMARY KEY (profesiogram_id, risk_assessment_id)
);

ALTER TABLE sst.occupational_exams
  ADD COLUMN IF NOT EXISTS profesiogram_id uuid REFERENCES sst.profesiograms(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS sst.exam_paraclinicals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  exam_id         uuid NOT NULL REFERENCES sst.occupational_exams(id) ON DELETE CASCADE,
  paraclinical_id uuid NOT NULL REFERENCES sst.paraclinical_catalog(id),
  result_value    text,
  is_abnormal     boolean NOT NULL DEFAULT false,
  document_path   text,
  performed_at    date,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 5. EPP, inventario, inspecciones, compras y presupuesto
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.epp_catalog (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code                       text NOT NULL,
  name                       text NOT NULL,
  category                   sst.epp_category NOT NULL,
  unit                       text NOT NULL DEFAULT 'unidad',
  is_special                 boolean NOT NULL DEFAULT false,
  requires_serial            boolean NOT NULL DEFAULT false,
  requires_inspection        boolean NOT NULL DEFAULT false,
  inspection_frequency_days  integer CHECK (inspection_frequency_days IS NULL OR inspection_frequency_days > 0),
  useful_life_days           integer CHECK (useful_life_days IS NULL OR useful_life_days > 0),
  min_stock                  integer NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  reorder_point              integer NOT NULL DEFAULT 0 CHECK (reorder_point >= 0),
  reference_unit_cost        numeric(14,2) NOT NULL DEFAULT 0 CHECK (reference_unit_cost >= 0),
  notes                      text,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  deleted_at                 timestamptz,
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS sst.epp_position_matrix (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  position_id                uuid NOT NULL REFERENCES core.positions(id) ON DELETE CASCADE,
  area_id                    uuid REFERENCES core.areas(id) ON DELETE CASCADE,
  epp_id                     uuid NOT NULL REFERENCES sst.epp_catalog(id) ON DELETE CASCADE,
  quantity                   integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  is_required                boolean NOT NULL DEFAULT true,
  replacement_frequency_days integer CHECK (replacement_frequency_days IS NULL OR replacement_frequency_days > 0),
  risk_assessment_id         uuid REFERENCES sst.risk_assessments(id) ON DELETE SET NULL,
  notes                      text,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, position_id, area_id, epp_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_epp_matrix_no_area
  ON sst.epp_position_matrix (tenant_id, position_id, epp_id)
  WHERE area_id IS NULL;

CREATE TABLE IF NOT EXISTS sst.epp_inventory (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id           uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  epp_id            uuid NOT NULL REFERENCES sst.epp_catalog(id) ON DELETE CASCADE,
  batch             text NOT NULL DEFAULT 'GENERAL',
  quantity_on_hand  integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved integer NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  min_stock         integer NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  reorder_point     integer NOT NULL DEFAULT 0 CHECK (reorder_point >= 0),
  unit_cost         numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  last_movement_at  timestamptz,
  UNIQUE (tenant_id, site_id, epp_id, batch)
);

CREATE TABLE IF NOT EXISTS sst.epp_special_items (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  epp_id                    uuid NOT NULL REFERENCES sst.epp_catalog(id) ON DELETE CASCADE,
  site_id                   uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  serial_number             text NOT NULL,
  asset_tag                 text,
  manufacture_date          date,
  expiration_date           date,
  inspection_frequency_days integer NOT NULL CHECK (inspection_frequency_days > 0),
  last_inspection_at        date,
  next_inspection_at        date,
  state                     sst.epp_state NOT NULL DEFAULT 'operativo',
  assigned_employee_id      uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  certificate_path          text,
  notes                     text,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, serial_number)
);

CREATE TABLE IF NOT EXISTS sst.epp_inspections (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  special_item_id    uuid NOT NULL REFERENCES sst.epp_special_items(id) ON DELETE CASCADE,
  inspection_type    sst.inspection_type NOT NULL,
  inspected_at       date NOT NULL,
  inspector_name     text NOT NULL,
  result             sst.inspection_result NOT NULL,
  findings           text,
  next_inspection_at date,
  evidence_path      text,
  certificate_number text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.inventory_movements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id         uuid NOT NULL REFERENCES core.sites(id),
  epp_id          uuid NOT NULL REFERENCES sst.epp_catalog(id),
  special_item_id uuid REFERENCES sst.epp_special_items(id),
  movement_type   text NOT NULL
                  CHECK (movement_type IN ('entrada', 'salida', 'ajuste', 'devolucion', 'baja')),
  quantity        integer NOT NULL CHECK (quantity <> 0),
  unit_cost       numeric(14,2) NOT NULL DEFAULT 0,
  reference_type  text,
  reference_id    uuid,
  occurred_at     timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  notes           text
);

CREATE TABLE IF NOT EXISTS sst.epp_budgets (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year             integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  category         text NOT NULL DEFAULT 'epp',
  projected_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (projected_amount >= 0),
  executed_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (executed_amount >= 0),
  currency         char(3) NOT NULL DEFAULT 'COP',
  notes            text,
  UNIQUE (tenant_id, year, category)
);

CREATE TABLE IF NOT EXISTS sst.purchase_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  request_number    text NOT NULL,
  status            sst.purchase_status NOT NULL DEFAULT 'solicitado',
  requested_by      uuid REFERENCES auth.users(id),
  approved_by       uuid REFERENCES auth.users(id),
  budget_id         uuid REFERENCES sst.epp_budgets(id),
  supplier          text,
  quote_number      text,
  expected_delivery date,
  total             numeric(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, request_number)
);

CREATE TABLE IF NOT EXISTS sst.purchase_request_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  request_id        uuid NOT NULL REFERENCES sst.purchase_requests(id) ON DELETE CASCADE,
  epp_id            uuid NOT NULL REFERENCES sst.epp_catalog(id),
  quantity          integer NOT NULL CHECK (quantity > 0),
  unit_cost         numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  received_quantity integer NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
  UNIQUE (request_id, epp_id)
);

-- ---------------------------------------------------------------------------
-- 6. Biometría y entrega de EPP
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.biometric_consents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  consent_version text NOT NULL,
  accepted_at     timestamptz NOT NULL DEFAULT now(),
  evidence_path   text,
  revoked_at      timestamptz
);

CREATE TABLE IF NOT EXISTS sst.biometric_templates (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id        uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  consent_id         uuid REFERENCES sst.biometric_consents(id),
  finger_position    text NOT NULL DEFAULT 'indice_derecho',
  template_format    text NOT NULL,
  template_encrypted bytea NOT NULL,
  template_hash      text NOT NULL,
  quality_score      numeric(5,2),
  status             text NOT NULL DEFAULT 'activa'
                     CHECK (status IN ('activa', 'revocada')),
  enrolled_at        timestamptz NOT NULL DEFAULT now(),
  revoked_at         timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_biometric_active
  ON sst.biometric_templates (tenant_id, employee_id, finger_position)
  WHERE status = 'activa';

CREATE TABLE IF NOT EXISTS sst.biometric_verifications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  template_id     uuid REFERENCES sst.biometric_templates(id),
  purpose         text NOT NULL DEFAULT 'epp_delivery',
  result          sst.biometric_result NOT NULL,
  match_score     numeric(5,2),
  device_id       text NOT NULL,
  device_model    text,
  app_version     text,
  provider        text NOT NULL DEFAULT 'mock',
  captured_at     timestamptz NOT NULL DEFAULT now(),
  ip_address      inet,
  geolocation     jsonb,
  fallback_reason text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS sst.epp_deliveries (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id              uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  site_id                  uuid NOT NULL REFERENCES core.sites(id),
  area_id                  uuid REFERENCES core.areas(id),
  position_id              uuid REFERENCES core.positions(id),
  delivered_by             uuid NOT NULL REFERENCES auth.users(id),
  biometric_verification_id uuid REFERENCES sst.biometric_verifications(id),
  status                   sst.delivery_status NOT NULL DEFAULT 'borrador',
  idempotency_key          text NOT NULL,
  checklist_completed      boolean NOT NULL DEFAULT false,
  device_id                text,
  app_version              text,
  delivered_at             timestamptz NOT NULL DEFAULT now(),
  notes                    text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS sst.epp_delivery_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  delivery_id      uuid NOT NULL REFERENCES sst.epp_deliveries(id) ON DELETE CASCADE,
  epp_id           uuid NOT NULL REFERENCES sst.epp_catalog(id),
  special_item_id  uuid REFERENCES sst.epp_special_items(id),
  quantity         integer NOT NULL CHECK (quantity > 0),
  unit_cost        numeric(14,2) NOT NULL DEFAULT 0,
  serial_number    text,
  expiration_date  date,
  condition        text,
  notes            text
);

CREATE TABLE IF NOT EXISTS sst.epp_delivery_checklist (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  delivery_id   uuid NOT NULL REFERENCES sst.epp_deliveries(id) ON DELETE CASCADE,
  item_code     text NOT NULL,
  description   text NOT NULL,
  completed     boolean NOT NULL DEFAULT false,
  evidence_path text
);

CREATE TABLE IF NOT EXISTS sst.epp_receipts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  delivery_id        uuid NOT NULL UNIQUE REFERENCES sst.epp_deliveries(id) ON DELETE CASCADE,
  verification_id    uuid REFERENCES sst.biometric_verifications(id),
  receipt_number     text NOT NULL,
  hash_algorithm     text NOT NULL DEFAULT 'SHA-256',
  receipt_hash       text NOT NULL,
  signature_algorithm text,
  signature_value    text,
  receipt_json       jsonb NOT NULL,
  receipt_html       text,
  signed_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, receipt_number)
);

-- ---------------------------------------------------------------------------
-- 7. Catálogo EPP inicial por empresa
-- ---------------------------------------------------------------------------
INSERT INTO sst.epp_catalog
  (tenant_id, code, name, category, is_special, requires_serial,
   requires_inspection, inspection_frequency_days, useful_life_days,
   min_stock, reorder_point)
SELECT t.id, v.code, v.name, v.category::sst.epp_category,
       v.is_special, v.requires_serial, v.requires_inspection,
       v.inspection_frequency_days, v.useful_life_days,
       v.min_stock, v.reorder_point
FROM core.tenants t
CROSS JOIN (VALUES
  ('EPP-CASCO', 'Casco de seguridad', 'cabeza', false, false, false, NULL, 1825, 2, 5),
  ('EPP-GAFAS', 'Gafas de seguridad', 'visual', false, false, false, NULL, 365, 2, 5),
  ('EPP-AUDITIVO', 'Protección auditiva', 'auditivo', false, false, false, NULL, 180, 5, 10),
  ('EPP-RESPIRADOR', 'Respirador', 'respiratorio', false, false, false, NULL, 90, 5, 10),
  ('EPP-GUANTES', 'Guantes de protección', 'manos', false, false, false, NULL, 90, 10, 20),
  ('EPP-BOTAS', 'Botas de seguridad', 'pies', false, false, false, NULL, 365, 2, 5),
  ('EPP-CHALECO', 'Chaleco reflectivo', 'cuerpo', false, false, false, NULL, 365, 2, 5),
  ('EPP-ARNES', 'Arnés de seguridad', 'alturas', true, true, true, 180, 1825, 1, 2),
  ('EPP-PLOMADO', 'Chaleco plomado', 'radiacion', true, true, true, 365, 1825, 1, 2),
  ('EPP-DIELECTRICO', 'Guantes dieléctricos', 'electrico', true, true, true, 180, 365, 1, 2)
) AS v(code, name, category, is_special, requires_serial, requires_inspection,
       inspection_frequency_days, useful_life_days, min_stock, reorder_point)
ON CONFLICT (tenant_id, code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 8. RLS genérica para tablas con tenant_id
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'risk_matrix_levels', 'risk_assessments', 'risk_controls',
    'profesiograms', 'profesiogram_exams', 'profesiogram_paraclinicals',
    'profesiogram_risks', 'exam_paraclinicals',
    'epp_catalog', 'epp_position_matrix', 'epp_inventory', 'epp_special_items',
    'epp_inspections', 'inventory_movements', 'epp_budgets',
    'purchase_requests', 'purchase_request_items',
    'biometric_consents', 'biometric_templates', 'biometric_verifications',
    'epp_deliveries', 'epp_delivery_items', 'epp_delivery_checklist', 'epp_receipts'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE sst.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.read''))',
      t || '_member_select', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR ALL USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id)) WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id))',
      t || '_manager_write', t
    );
  END LOOP;
END $$;

ALTER TABLE sst.hazard_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY hazard_catalog_read ON sst.hazard_catalog
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
CREATE POLICY hazard_catalog_platform_write ON sst.hazard_catalog
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

ALTER TABLE sst.paraclinical_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY paraclinical_catalog_read ON sst.paraclinical_catalog
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
CREATE POLICY paraclinical_catalog_platform_write ON sst.paraclinical_catalog
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

-- El colaborador puede consultar sus propias entregas y comprobantes.
CREATE POLICY epp_deliveries_self_read ON sst.epp_deliveries
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
  );

CREATE POLICY epp_receipts_self_read ON sst.epp_receipts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM sst.epp_deliveries d
       WHERE d.id = delivery_id
         AND d.employee_id = app.current_employee_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 9. Triggers de updated_at y auditoría
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'risk_assessments', 'risk_controls', 'profesiograms',
    'epp_catalog', 'epp_position_matrix', 'epp_special_items',
    'purchase_requests', 'epp_deliveries'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_touch ON sst.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_touch BEFORE UPDATE ON sst.%I FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at()',
      t, t
    );
  END LOOP;
END $$;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'risk_assessments', 'risk_controls', 'profesiograms',
    'epp_catalog', 'epp_position_matrix', 'epp_special_items',
    'epp_inspections', 'inventory_movements', 'epp_budgets',
    'purchase_requests', 'purchase_request_items',
    'epp_deliveries', 'epp_receipts'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_audit ON sst.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_audit AFTER INSERT OR UPDATE OR DELETE ON sst.%I FOR EACH ROW EXECUTE FUNCTION app.audit_row_change()',
      t, t
    );
  END LOOP;
END $$;

COMMIT;
