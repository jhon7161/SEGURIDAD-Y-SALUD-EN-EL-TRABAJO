-- ============================================================================
-- Espacios de trabajo SST: 60 componentes dedicados, registros y evidencia
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Registro maestro de los 60 componentes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.standard_workspace_definitions (
  standard_code   text PRIMARY KEY REFERENCES sst.standards_catalog(code) ON DELETE CASCADE,
  component_key   text NOT NULL UNIQUE,
  workspace_type  text NOT NULL
                  CHECK (workspace_type IN ('record','responsible','resources','high_risk')),
  evidence_kind   text NOT NULL DEFAULT 'standard_record',
  module_path     text NOT NULL,
  auto_rule       text,
  required_fields text[] NOT NULL DEFAULT '{}'::text[],
  field_schema    jsonb NOT NULL DEFAULT '[]'::jsonb,
  phase           smallint NOT NULL CHECK (phase BETWEEN 1 AND 4),
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE sst.standard_workspace_definitions IS
  'Define el componente dedicado y los campos propios de cada uno de los 60 estándares.';

-- ----------------------------------------------------------------------------
-- 2. Registro estructurado por estándar
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.standard_records (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code         text NOT NULL REFERENCES sst.standard_workspace_definitions(standard_code) ON DELETE CASCADE,
  status                text NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','in_progress','complete','verified')),
  payload               jsonb NOT NULL DEFAULT '{}'::jsonb,
  summary               text,
  responsible_user_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  responsible_employee_id uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  due_date              date,
  completed_at          timestamptz,
  manual_override       boolean NOT NULL DEFAULT false,
  override_status       text CHECK (override_status IN ('pending','compliant','partial','non_compliant','not_applicable')),
  override_reason       text,
  override_by           uuid REFERENCES auth.users(id),
  override_at           timestamptz,
  created_by            uuid REFERENCES auth.users(id),
  updated_by            uuid REFERENCES auth.users(id),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  UNIQUE (tenant_id, standard_code)
);

CREATE INDEX IF NOT EXISTS idx_standard_records_tenant
  ON sst.standard_records (tenant_id, standard_code)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.standard_record_history (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id     uuid NOT NULL REFERENCES sst.standard_records(id) ON DELETE CASCADE,
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code text NOT NULL,
  status        text NOT NULL,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  summary       text,
  changed_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_standard_record_history_record
  ON sst.standard_record_history (record_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_standard_record_history_tenant
  ON sst.standard_record_history (tenant_id, standard_code, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Ajuste manual auditado en la autoevaluación
-- ----------------------------------------------------------------------------
ALTER TABLE sst.self_assessment_items
  ADD COLUMN IF NOT EXISTS override_reason text,
  ADD COLUMN IF NOT EXISTS override_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS override_at timestamptz;

-- ----------------------------------------------------------------------------
-- 4. Responsable del SG-SST con historial
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.sst_responsibles (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id         uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  user_id             uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name           text NOT NULL,
  document_number     text,
  position_name       text,
  designation_date    date NOT NULL,
  end_date            date,
  change_reason       text,
  change_notes        text,
  license_number      text,
  license_expires_at  date,
  license_file_path   text,
  course_date         date,
  course_file_path    text,
  course_expires_at   date,
  is_current          boolean NOT NULL DEFAULT true,
  created_by          uuid REFERENCES auth.users(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CHECK (end_date IS NULL OR end_date >= designation_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sst_responsible_current
  ON sst.sst_responsibles (tenant_id)
  WHERE is_current AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_responsibles_tenant
  ON sst.sst_responsibles (tenant_id, designation_date DESC)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 5. Asignación de recursos y proyección EPP
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.resource_allocations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year             integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  category         text NOT NULL,
  name             text NOT NULL,
  approved_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (approved_amount >= 0),
  executed_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (executed_amount >= 0),
  committed_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (committed_amount >= 0),
  responsible      text,
  start_date       date,
  end_date         date,
  evidence_path    text,
  notes            text,
  status           text NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft','approved','closed')),
  created_by       uuid REFERENCES auth.users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);

CREATE TABLE IF NOT EXISTS sst.resource_allocation_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id    uuid NOT NULL REFERENCES sst.resource_allocations(id) ON DELETE CASCADE,
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  concept          text NOT NULL,
  description      text,
  approved_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (approved_amount >= 0),
  executed_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (executed_amount >= 0),
  committed_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (committed_amount >= 0),
  evidence_path    text,
  sort_order       integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resource_allocations_tenant
  ON sst.resource_allocations (tenant_id, year)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resource_allocation_items_allocation
  ON sst.resource_allocation_items (allocation_id, sort_order);

CREATE TABLE IF NOT EXISTS sst.epp_projection_runs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year         integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  assumptions  jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status       text NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft','approved')),
  created_by   uuid REFERENCES auth.users(id),
  approved_by  uuid REFERENCES auth.users(id),
  approved_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.epp_projection_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id       uuid NOT NULL REFERENCES sst.epp_projection_runs(id) ON DELETE CASCADE,
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  epp_code     text NOT NULL,
  epp_name     text NOT NULL,
  quantity     numeric(14,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit_cost    numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  total_cost   numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  notes        text
);

CREATE INDEX IF NOT EXISTS idx_epp_projection_runs_tenant
  ON sst.epp_projection_runs (tenant_id, year);
CREATE INDEX IF NOT EXISTS idx_epp_projection_items_run
  ON sst.epp_projection_items (run_id);

-- ----------------------------------------------------------------------------
-- 6. Trabajadores de alto riesgo y mediciones especiales
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.high_risk_workers (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id           uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  site_id               uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id               uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  position_id           uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  critical_activity_code text NOT NULL REFERENCES sst.critical_activity_catalog(code),
  risk_level            app.risk_level NOT NULL,
  start_date            date NOT NULL DEFAULT current_date,
  end_date              date,
  pension_scheme        text,
  pension_entity        text,
  pension_evidence_path text,
  notes                 text,
  status                text NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active','inactive')),
  created_by            uuid REFERENCES auth.users(id),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_high_risk_worker_active
  ON sst.high_risk_workers (tenant_id, employee_id, critical_activity_code)
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_high_risk_workers_tenant
  ON sst.high_risk_workers (tenant_id, risk_level, status)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.special_measurements (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  worker_id        uuid NOT NULL REFERENCES sst.high_risk_workers(id) ON DELETE CASCADE,
  measurement_type text NOT NULL,
  measurement_date date NOT NULL DEFAULT current_date,
  next_date        date,
  provider         text,
  result           text,
  concept          text,
  evidence_path    text,
  notes            text,
  created_by       uuid REFERENCES auth.users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);

CREATE INDEX IF NOT EXISTS idx_special_measurements_worker
  ON sst.special_measurements (worker_id, measurement_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_special_measurements_tenant
  ON sst.special_measurements (tenant_id, next_date)
  WHERE deleted_at IS NULL;

-- Definiciones de los 60 componentes dedicados
INSERT INTO sst.standard_workspace_definitions
  (standard_code, component_key, workspace_type, evidence_kind, module_path, auto_rule, required_fields, field_schema, phase)
VALUES
  ('1.1.1', 'Standard111Responsible', 'responsible', 'responsible', '/app/sst/estandares/1.1.1', NULL, '{}'::text[], '[]'::jsonb, 1),
  ('1.1.2', 'Standard112', 'record', 'standard_record', '/app/sst/estandares/1.1.2', NULL, ARRAY['levels','responsibilities','approval_date','communication_date']::text[], '[{"key":"levels","label":"Niveles, cargos o procesos con responsabilidad asignada","type":"textarea","required":true},{"key":"responsibilities","label":"Responsabilidades asignadas","type":"textarea","required":true},{"key":"approval_date","label":"Fecha de aprobación","type":"date","required":true},{"key":"communication_date","label":"Fecha de comunicación","type":"date","required":true}]'::jsonb, 2),
  ('1.1.3', 'Standard113Resources', 'resources', 'resources', '/app/sst/estandares/1.1.3', NULL, '{}'::text[], '[]'::jsonb, 1),
  ('1.1.4', 'Standard114', 'record', 'standard_record', '/app/sst/estandares/1.1.4', NULL, ARRAY['affiliation_summary','arl_name','payment_period']::text[], '[{"key":"affiliation_summary","label":"Resumen de afiliaciones verificadas","type":"textarea","required":true},{"key":"arl_name","label":"ARL","type":"text","required":true},{"key":"payment_period","label":"Periodo de pago verificado","type":"text","required":true},{"key":"coverage_notes","label":"Observaciones de cobertura","type":"textarea","required":false}]'::jsonb, 2),
  ('1.1.5', 'Standard115HighRisk', 'high_risk', 'high_risk', '/app/sst/estandares/1.1.5', NULL, '{}'::text[], '[]'::jsonb, 1),
  ('1.1.6', 'Standard116', 'record', 'standard_record', '/app/sst/estandares/1.1.6', NULL, ARRAY['constitution_date','members','period_start','period_end']::text[], '[{"key":"constitution_date","label":"Fecha de constitución","type":"date","required":true},{"key":"members","label":"Integrantes y cargos","type":"textarea","required":true},{"key":"period_start","label":"Inicio del periodo","type":"date","required":true},{"key":"period_end","label":"Fin del periodo","type":"date","required":true},{"key":"meetings","label":"Reuniones realizadas","type":"textarea","required":false}]'::jsonb, 2),
  ('1.1.7', 'Standard117', 'record', 'standard_record', '/app/sst/estandares/1.1.7', NULL, ARRAY['training_date','topics']::text[], '[{"key":"training_date","label":"Fecha de capacitación","type":"date","required":true},{"key":"hours","label":"Horas","type":"number","required":false},{"key":"participants","label":"Participantes","type":"number","required":false},{"key":"topics","label":"Temas tratados","type":"textarea","required":true},{"key":"certificate_reference","label":"Referencia de certificados","type":"text","required":false}]'::jsonb, 3),
  ('1.1.8', 'Standard118', 'record', 'standard_record', '/app/sst/estandares/1.1.8', NULL, ARRAY['constitution_date','members','period_start','period_end']::text[], '[{"key":"constitution_date","label":"Fecha de constitución","type":"date","required":true},{"key":"members","label":"Integrantes y cargos","type":"textarea","required":true},{"key":"period_start","label":"Inicio del periodo","type":"date","required":true},{"key":"period_end","label":"Fin del periodo","type":"date","required":true},{"key":"meetings","label":"Reuniones realizadas","type":"textarea","required":false}]'::jsonb, 2),
  ('1.2.1', 'Standard121', 'record', 'standard_record', '/app/sst/estandares/1.2.1', NULL, ARRAY['activities','responsible']::text[], '[{"key":"program_year","label":"Año del programa","type":"number","required":false},{"key":"activities","label":"Actividades programadas","type":"textarea","required":true},{"key":"coverage_target","label":"Cobertura objetivo (%)","type":"number","required":false},{"key":"budget","label":"Presupuesto","type":"number","required":false},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 3),
  ('1.2.2', 'Standard122', 'record', 'standard_record', '/app/sst/estandares/1.2.2', NULL, ARRAY['induction_date','topics']::text[], '[{"key":"induction_date","label":"Fecha de inducción o reinducción","type":"date","required":true},{"key":"workers","label":"Trabajadores cubiertos","type":"number","required":false},{"key":"topics","label":"Temas tratados","type":"textarea","required":true},{"key":"evaluation","label":"Resultado de la evaluación","type":"textarea","required":false}]'::jsonb, 2),
  ('1.2.3', 'Standard123', 'record', 'standard_record', '/app/sst/estandares/1.2.3', NULL, ARRAY['responsible_name','course_date','certificate_number']::text[], '[{"key":"responsible_name","label":"Nombre del responsable","type":"text","required":true},{"key":"course_date","label":"Fecha del curso","type":"date","required":true},{"key":"course_hours","label":"Horas del curso","type":"number","required":false},{"key":"certificate_number","label":"Número de certificado","type":"text","required":true},{"key":"expires_at","label":"Vigencia","type":"date","required":false}]'::jsonb, 3),
  ('2.1.1', 'Standard211', 'record', 'standard_record', '/app/sst/estandares/2.1.1', NULL, ARRAY['policy_date','signed_by','communication_date','review_date','policy_summary']::text[], '[{"key":"policy_date","label":"Fecha de la política","type":"date","required":true},{"key":"signed_by","label":"Firmada por","type":"text","required":true},{"key":"communication_date","label":"Fecha de comunicación","type":"date","required":true},{"key":"review_date","label":"Fecha de revisión","type":"date","required":true},{"key":"policy_summary","label":"Resumen y alcance","type":"textarea","required":true}]'::jsonb, 2),
  ('2.2.1', 'Standard221', 'record', 'standard_record', '/app/sst/estandares/2.2.1', NULL, ARRAY['objective','indicator','target','period','responsible']::text[], '[{"key":"objective","label":"Objetivo","type":"textarea","required":true},{"key":"indicator","label":"Indicador","type":"text","required":true},{"key":"target","label":"Meta","type":"text","required":true},{"key":"period","label":"Periodo","type":"text","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 3),
  ('2.3.1', 'Standard231', 'record', 'standard_record', '/app/sst/estandares/2.3.1', NULL, ARRAY['assessment_date','scope','findings','action_plan']::text[], '[{"key":"assessment_date","label":"Fecha de evaluación","type":"date","required":true},{"key":"scope","label":"Alcance","type":"textarea","required":true},{"key":"findings","label":"Hallazgos","type":"textarea","required":true},{"key":"action_plan","label":"Plan de acción","type":"textarea","required":true}]'::jsonb, 3),
  ('2.4.1', 'Standard241', 'record', 'standard_record', '/app/sst/estandares/2.4.1', NULL, ARRAY['activities','responsible','approval_date']::text[], '[{"key":"plan_year","label":"Año","type":"number","required":false},{"key":"activities","label":"Actividades","type":"textarea","required":true},{"key":"budget","label":"Presupuesto","type":"number","required":false},{"key":"responsible","label":"Responsable","type":"text","required":true},{"key":"approval_date","label":"Fecha de aprobación","type":"date","required":true}]'::jsonb, 3),
  ('2.5.1', 'Standard251', 'record', 'standard_record', '/app/sst/estandares/2.5.1', NULL, ARRAY['archive_location','retention_policy','responsible','inventory_date']::text[], '[{"key":"archive_location","label":"Ubicación del archivo","type":"text","required":true},{"key":"retention_policy","label":"Política de retención","type":"textarea","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true},{"key":"inventory_date","label":"Fecha de inventario","type":"date","required":true}]'::jsonb, 3),
  ('2.6.1', 'Standard261', 'record', 'standard_record', '/app/sst/estandares/2.6.1', NULL, ARRAY['report_date','audience','results','decisions']::text[], '[{"key":"report_date","label":"Fecha del informe","type":"date","required":true},{"key":"audience","label":"Audiencia","type":"text","required":true},{"key":"results","label":"Resultados presentados","type":"textarea","required":true},{"key":"decisions","label":"Decisiones","type":"textarea","required":true}]'::jsonb, 3),
  ('2.7.1', 'Standard271', 'record', 'standard_record', '/app/sst/estandares/2.7.1', NULL, ARRAY['matrix_date','legal_requirements','review_responsible','last_review']::text[], '[{"key":"matrix_date","label":"Fecha de la matriz","type":"date","required":true},{"key":"legal_requirements","label":"Requisitos legales aplicables","type":"textarea","required":true},{"key":"review_responsible","label":"Responsable de revisión","type":"text","required":true},{"key":"last_review","label":"Última revisión","type":"date","required":true}]'::jsonb, 3),
  ('2.8.1', 'Standard281', 'record', 'standard_record', '/app/sst/estandares/2.8.1', NULL, ARRAY['channels','auto_report','communication_date','responsible']::text[], '[{"key":"channels","label":"Canales de comunicación","type":"textarea","required":true},{"key":"auto_report","label":"Mecanismo de auto reporte","type":"textarea","required":true},{"key":"communication_date","label":"Fecha de comunicación","type":"date","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 3),
  ('2.9.1', 'Standard291', 'record', 'standard_record', '/app/sst/estandares/2.9.1', NULL, ARRAY['procedure_date','criteria','evaluation_examples']::text[], '[{"key":"procedure_date","label":"Fecha del procedimiento","type":"date","required":true},{"key":"criteria","label":"Criterios de SST para compras","type":"textarea","required":true},{"key":"evaluation_examples","label":"Ejemplos de evaluación","type":"textarea","required":true}]'::jsonb, 3),
  ('2.10.1', 'Standard2101', 'record', 'standard_record', '/app/sst/estandares/2.10.1', NULL, ARRAY['evaluation_date','criteria','results']::text[], '[{"key":"evaluation_date","label":"Fecha de evaluación","type":"date","required":true},{"key":"criteria","label":"Criterios de evaluación","type":"textarea","required":true},{"key":"providers_evaluated","label":"Proveedores evaluados","type":"number","required":false},{"key":"results","label":"Resultados","type":"textarea","required":true}]'::jsonb, 3),
  ('2.11.1', 'Standard2111', 'record', 'standard_record', '/app/sst/estandares/2.11.1', NULL, ARRAY['change_description','change_date','risk_impact','actions','approved_by']::text[], '[{"key":"change_description","label":"Descripción del cambio","type":"textarea","required":true},{"key":"change_date","label":"Fecha","type":"date","required":true},{"key":"risk_impact","label":"Impacto en SST","type":"textarea","required":true},{"key":"actions","label":"Acciones","type":"textarea","required":true},{"key":"approved_by","label":"Aprobado por","type":"text","required":true}]'::jsonb, 3),
  ('3.1.1', 'Standard311', 'record', 'standard_record', '/app/sst/estandares/3.1.1', NULL, ARRAY['variables','findings']::text[], '[{"key":"diagnosis_year","label":"Año del diagnóstico","type":"number","required":false},{"key":"population","label":"Población evaluada","type":"number","required":false},{"key":"variables","label":"Variables analizadas","type":"textarea","required":true},{"key":"findings","label":"Hallazgos","type":"textarea","required":true}]'::jsonb, 2),
  ('3.1.2', 'Standard312', 'record', 'standard_record', '/app/sst/estandares/3.1.2', NULL, ARRAY['activities','responsible']::text[], '[{"key":"program_year","label":"Año","type":"number","required":false},{"key":"activities","label":"Actividades","type":"textarea","required":true},{"key":"participants","label":"Participantes","type":"number","required":false},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 2),
  ('3.1.3', 'Standard313', 'record', 'standard_record', '/app/sst/estandares/3.1.3', NULL, ARRAY['medical_provider','shared_date']::text[], '[{"key":"profiles_shared","label":"Perfiles enviados","type":"number","required":false},{"key":"medical_provider","label":"Médico o IPS","type":"text","required":true},{"key":"shared_date","label":"Fecha de envío","type":"date","required":true},{"key":"observations","label":"Observaciones","type":"textarea","required":false}]'::jsonb, 2),
  ('3.1.4', 'Standard314', 'record', 'standard_record', '/app/sst/estandares/3.1.4', NULL, ARRAY['aptitude_results','next_exams']::text[], '[{"key":"exam_year","label":"Año","type":"number","required":false},{"key":"workers_evaluated","label":"Trabajadores evaluados","type":"number","required":false},{"key":"aptitude_results","label":"Conceptos de aptitud","type":"textarea","required":true},{"key":"next_exams","label":"Próximos exámenes","type":"textarea","required":true}]'::jsonb, 2),
  ('3.1.5', 'Standard315', 'record', 'standard_record', '/app/sst/estandares/3.1.5', NULL, ARRAY['custodian','agreement_date','storage_location','access_policy']::text[], '[{"key":"custodian","label":"Custodio","type":"text","required":true},{"key":"agreement_date","label":"Fecha del acuerdo","type":"date","required":true},{"key":"storage_location","label":"Ubicación","type":"text","required":true},{"key":"access_policy","label":"Política de acceso","type":"textarea","required":true}]'::jsonb, 2),
  ('3.1.6', 'Standard316', 'record', 'standard_record', '/app/sst/estandares/3.1.6', NULL, ARRAY['actions','verification_date']::text[], '[{"key":"recommendations_count","label":"Recomendaciones emitidas","type":"number","required":false},{"key":"implemented_count","label":"Recomendaciones implementadas","type":"number","required":false},{"key":"actions","label":"Acciones implementadas","type":"textarea","required":true},{"key":"verification_date","label":"Fecha de verificación","type":"date","required":true}]'::jsonb, 2),
  ('3.1.7', 'Standard317', 'record', 'standard_record', '/app/sst/estandares/3.1.7', NULL, ARRAY['activities','topics']::text[], '[{"key":"program_year","label":"Año","type":"number","required":false},{"key":"activities","label":"Actividades","type":"textarea","required":true},{"key":"participants","label":"Participantes","type":"number","required":false},{"key":"topics","label":"Temas","type":"textarea","required":true}]'::jsonb, 3),
  ('3.1.8', 'Standard318', 'record', 'standard_record', '/app/sst/estandares/3.1.8', NULL, ARRAY['inspection_date','water_supply','sanitary_services','waste_disposal','findings']::text[], '[{"key":"inspection_date","label":"Fecha de inspección","type":"date","required":true},{"key":"water_supply","label":"Agua potable","type":"select","required":true,"options":["Cumple","Parcial","No cumple"]},{"key":"sanitary_services","label":"Servicios sanitarios","type":"select","required":true,"options":["Cumple","Parcial","No cumple"]},{"key":"waste_disposal","label":"Disposición de basuras","type":"select","required":true,"options":["Cumple","Parcial","No cumple"]},{"key":"findings","label":"Hallazgos","type":"textarea","required":true}]'::jsonb, 3),
  ('3.1.9', 'Standard319', 'record', 'standard_record', '/app/sst/estandares/3.1.9', NULL, ARRAY['waste_types','manager','manifest_number','disposal_date','evidence']::text[], '[{"key":"waste_types","label":"Tipos de residuos","type":"textarea","required":true},{"key":"manager","label":"Gestor","type":"text","required":true},{"key":"manifest_number","label":"Número de manifiesto","type":"text","required":true},{"key":"disposal_date","label":"Fecha de disposición","type":"date","required":true},{"key":"evidence","label":"Evidencia","type":"textarea","required":true}]'::jsonb, 3),
  ('3.2.1', 'Standard321', 'record', 'standard_record', '/app/sst/estandares/3.2.1', NULL, ARRAY['event_date','event_type','worker','report_date','arl_report_number']::text[], '[{"key":"event_date","label":"Fecha del evento","type":"date","required":true},{"key":"event_type","label":"Tipo","type":"select","required":true,"options":["AT","EL","Incidente"]},{"key":"worker","label":"Trabajador","type":"text","required":true},{"key":"report_date","label":"Fecha de reporte","type":"date","required":true},{"key":"arl_report_number","label":"Número de reporte ARL","type":"text","required":true}]'::jsonb, 3),
  ('3.2.2', 'Standard322', 'record', 'standard_record', '/app/sst/estandares/3.2.2', NULL, ARRAY['investigation_date','event_description','causes','actions','copasst_participation']::text[], '[{"key":"investigation_date","label":"Fecha de investigación","type":"date","required":true},{"key":"event_description","label":"Descripción del evento","type":"textarea","required":true},{"key":"causes","label":"Causas","type":"textarea","required":true},{"key":"actions","label":"Acciones","type":"textarea","required":true},{"key":"copasst_participation","label":"Participación COPASST","type":"select","required":true,"options":["Sí","No","Parcial"]}]'::jsonb, 3),
  ('3.2.3', 'Standard323', 'record', 'standard_record', '/app/sst/estandares/3.2.3', NULL, ARRAY['analysis','conclusions']::text[], '[{"key":"year","label":"Año","type":"number","required":false},{"key":"total_events","label":"Total de eventos","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true},{"key":"conclusions","label":"Conclusiones","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.1', 'Standard331', 'record', 'standard_record', '/app/sst/estandares/3.3.1', NULL, ARRAY['period','formula','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"formula","label":"Fórmula","type":"text","required":true},{"key":"numerator","label":"Numerador","type":"number","required":false},{"key":"denominator","label":"Denominador","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.2', 'Standard332', 'record', 'standard_record', '/app/sst/estandares/3.3.2', NULL, ARRAY['period','formula','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"formula","label":"Fórmula","type":"text","required":true},{"key":"numerator","label":"Numerador","type":"number","required":false},{"key":"denominator","label":"Denominador","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.3', 'Standard333', 'record', 'standard_record', '/app/sst/estandares/3.3.3', NULL, ARRAY['period','formula','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"formula","label":"Fórmula","type":"text","required":true},{"key":"numerator","label":"Numerador","type":"number","required":false},{"key":"denominator","label":"Denominador","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.4', 'Standard334', 'record', 'standard_record', '/app/sst/estandares/3.3.4', NULL, ARRAY['period','formula','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"formula","label":"Fórmula","type":"text","required":true},{"key":"numerator","label":"Numerador","type":"number","required":false},{"key":"denominator","label":"Denominador","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.5', 'Standard335', 'record', 'standard_record', '/app/sst/estandares/3.3.5', NULL, ARRAY['period','formula','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"formula","label":"Fórmula","type":"text","required":true},{"key":"numerator","label":"Numerador","type":"number","required":false},{"key":"denominator","label":"Denominador","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('3.3.6', 'Standard336', 'record', 'standard_record', '/app/sst/estandares/3.3.6', NULL, ARRAY['period','analysis']::text[], '[{"key":"period","label":"Periodo","type":"text","required":true},{"key":"lost_days","label":"Días perdidos","type":"number","required":false},{"key":"worked_days","label":"Días trabajados","type":"number","required":false},{"key":"result","label":"Resultado","type":"number","required":false},{"key":"analysis","label":"Análisis","type":"textarea","required":true}]'::jsonb, 3),
  ('4.1.1', 'Standard411', 'record', 'standard_record', '/app/sst/estandares/4.1.1', NULL, ARRAY['methodology','scope','approval_date','responsible']::text[], '[{"key":"methodology","label":"Metodología","type":"textarea","required":true},{"key":"scope","label":"Alcance","type":"textarea","required":true},{"key":"approval_date","label":"Fecha de aprobación","type":"date","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 2),
  ('4.1.2', 'Standard412', 'record', 'standard_record', '/app/sst/estandares/4.1.2', NULL, ARRAY['matrix_date','participants','update_date','findings']::text[], '[{"key":"matrix_date","label":"Fecha de la matriz","type":"date","required":true},{"key":"participants","label":"Participantes","type":"textarea","required":true},{"key":"areas_covered","label":"Áreas cubiertas","type":"number","required":false},{"key":"update_date","label":"Fecha de actualización","type":"date","required":true},{"key":"findings","label":"Hallazgos","type":"textarea","required":true}]'::jsonb, 2),
  ('4.1.3', 'Standard413', 'record', 'standard_record', '/app/sst/estandares/4.1.3', NULL, ARRAY['substances','iarc_group','controls','inventory_date']::text[], '[{"key":"substances","label":"Sustancias carcinógenas o tóxicas","type":"textarea","required":true},{"key":"iarc_group","label":"Grupo IARC o toxicidad","type":"text","required":true},{"key":"controls","label":"Controles","type":"textarea","required":true},{"key":"inventory_date","label":"Fecha de inventario","type":"date","required":true}]'::jsonb, 4),
  ('4.1.4', 'Standard414', 'record', 'standard_record', '/app/sst/estandares/4.1.4', NULL, ARRAY['measurement_types','provider','measurement_date','results','copasst_shared']::text[], '[{"key":"measurement_types","label":"Tipos de medición","type":"textarea","required":true},{"key":"provider","label":"Proveedor","type":"text","required":true},{"key":"measurement_date","label":"Fecha de medición","type":"date","required":true},{"key":"results","label":"Resultados","type":"textarea","required":true},{"key":"copasst_shared","label":"Remitido al COPASST","type":"select","required":true,"options":["Sí","No","Parcial"]}]'::jsonb, 2),
  ('4.2.1', 'Standard421', 'record', 'standard_record', '/app/sst/estandares/4.2.1', NULL, ARRAY['controls','hierarchy','implementation_date','verification']::text[], '[{"key":"controls","label":"Medidas implementadas","type":"textarea","required":true},{"key":"hierarchy","label":"Jerarquía aplicada","type":"textarea","required":true},{"key":"implementation_date","label":"Fecha de implementación","type":"date","required":true},{"key":"verification","label":"Verificación","type":"textarea","required":true}]'::jsonb, 2),
  ('4.2.2', 'Standard422', 'record', 'standard_record', '/app/sst/estandares/4.2.2', NULL, ARRAY['verification_date','findings','actions']::text[], '[{"key":"verification_date","label":"Fecha de verificación","type":"date","required":true},{"key":"workers_participating","label":"Trabajadores participantes","type":"number","required":false},{"key":"findings","label":"Hallazgos","type":"textarea","required":true},{"key":"actions","label":"Acciones","type":"textarea","required":true}]'::jsonb, 4),
  ('4.2.3', 'Standard423', 'record', 'standard_record', '/app/sst/estandares/4.2.3', NULL, ARRAY['document_type','document_code','version','approval_date','delivery_date']::text[], '[{"key":"document_type","label":"Tipo","type":"select","required":true,"options":["Procedimiento","Instructivo","Ficha","Protocolo"]},{"key":"document_code","label":"Código","type":"text","required":true},{"key":"version","label":"Versión","type":"text","required":true},{"key":"approval_date","label":"Fecha de aprobación","type":"date","required":true},{"key":"delivery_date","label":"Fecha de entrega","type":"date","required":true}]'::jsonb, 3),
  ('4.2.4', 'Standard424', 'record', 'standard_record', '/app/sst/estandares/4.2.4', NULL, ARRAY['inspection_date','area_equipment','checklist','findings','actions']::text[], '[{"key":"inspection_date","label":"Fecha de inspección","type":"date","required":true},{"key":"area_equipment","label":"Área, máquina o equipo","type":"text","required":true},{"key":"checklist","label":"Lista de verificación","type":"textarea","required":true},{"key":"findings","label":"Hallazgos","type":"textarea","required":true},{"key":"actions","label":"Acciones","type":"textarea","required":true}]'::jsonb, 3),
  ('4.2.5', 'Standard425', 'record', 'standard_record', '/app/sst/estandares/4.2.5', NULL, ARRAY['equipment','maintenance_date','provider','activities','next_date']::text[], '[{"key":"equipment","label":"Equipo o instalación","type":"text","required":true},{"key":"maintenance_date","label":"Fecha de mantenimiento","type":"date","required":true},{"key":"provider","label":"Proveedor","type":"text","required":true},{"key":"activities","label":"Actividades","type":"textarea","required":true},{"key":"next_date","label":"Próximo mantenimiento","type":"date","required":true}]'::jsonb, 3),
  ('4.2.6', 'Standard426', 'record', 'standard_record', '/app/sst/estandares/4.2.6', NULL, ARRAY['verification_date']::text[], '[{"key":"deliveries","label":"Entregas realizadas","type":"number","required":false},{"key":"workers","label":"Trabajadores cubiertos","type":"number","required":false},{"key":"contractors","label":"Contratistas verificados","type":"number","required":false},{"key":"verification_date","label":"Fecha de verificación","type":"date","required":true},{"key":"observations","label":"Observaciones","type":"textarea","required":false}]'::jsonb, 2),
  ('5.1.1', 'Standard511', 'record', 'standard_record', '/app/sst/estandares/5.1.1', NULL, ARRAY['plan_date','threats','vulnerability','last_drill_date','review_date']::text[], '[{"key":"plan_date","label":"Fecha del plan","type":"date","required":true},{"key":"threats","label":"Amenazas identificadas","type":"textarea","required":true},{"key":"vulnerability","label":"Análisis de vulnerabilidad","type":"textarea","required":true},{"key":"drills","label":"Simulacros realizados","type":"number","required":false},{"key":"last_drill_date","label":"Último simulacro","type":"date","required":true},{"key":"review_date","label":"Fecha de revisión","type":"date","required":true}]'::jsonb, 3),
  ('5.1.2', 'Standard512', 'record', 'standard_record', '/app/sst/estandares/5.1.2', NULL, ARRAY['training_date','equipment','last_drill_date']::text[], '[{"key":"brigade_members","label":"Integrantes de la brigada","type":"number","required":false},{"key":"training_date","label":"Fecha de capacitación","type":"date","required":true},{"key":"equipment","label":"Dotación","type":"textarea","required":true},{"key":"last_drill_date","label":"Último simulacro","type":"date","required":true}]'::jsonb, 3),
  ('6.1.1', 'Standard611', 'record', 'standard_record', '/app/sst/estandares/6.1.1', NULL, ARRAY['indicators','targets','period','responsible']::text[], '[{"key":"indicators","label":"Indicadores definidos","type":"textarea","required":true},{"key":"targets","label":"Metas","type":"textarea","required":true},{"key":"period","label":"Periodo","type":"text","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true}]'::jsonb, 3),
  ('6.1.2', 'Standard612', 'record', 'standard_record', '/app/sst/estandares/6.1.2', NULL, ARRAY['audit_date','scope','auditor','findings','report_date']::text[], '[{"key":"audit_date","label":"Fecha de auditoría","type":"date","required":true},{"key":"scope","label":"Alcance","type":"textarea","required":true},{"key":"auditor","label":"Auditor","type":"text","required":true},{"key":"findings","label":"Hallazgos","type":"textarea","required":true},{"key":"report_date","label":"Fecha del informe","type":"date","required":true}]'::jsonb, 3),
  ('6.1.3', 'Standard613', 'record', 'standard_record', '/app/sst/estandares/6.1.3', NULL, ARRAY['review_date','participants','inputs','decisions']::text[], '[{"key":"review_date","label":"Fecha de revisión","type":"date","required":true},{"key":"participants","label":"Participantes","type":"textarea","required":true},{"key":"inputs","label":"Entradas revisadas","type":"textarea","required":true},{"key":"decisions","label":"Decisiones","type":"textarea","required":true}]'::jsonb, 3),
  ('6.1.4', 'Standard614', 'record', 'standard_record', '/app/sst/estandares/6.1.4', NULL, ARRAY['communication_date','copasst_participants','topics','evidence']::text[], '[{"key":"communication_date","label":"Fecha de comunicación","type":"date","required":true},{"key":"copasst_participants","label":"Participantes del COPASST","type":"textarea","required":true},{"key":"topics","label":"Temas","type":"textarea","required":true},{"key":"evidence","label":"Evidencia","type":"text","required":true}]'::jsonb, 3),
  ('7.1.1', 'Standard711', 'record', 'standard_record', '/app/sst/estandares/7.1.1', NULL, ARRAY['action','cause','responsible','due_date','status']::text[], '[{"key":"action","label":"Acción","type":"textarea","required":true},{"key":"cause","label":"Causa","type":"textarea","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true},{"key":"due_date","label":"Fecha compromiso","type":"date","required":true},{"key":"status","label":"Estado","type":"select","required":true,"options":["Pendiente","En ejecución","Cerrada"]},{"key":"effectiveness","label":"Verificación de eficacia","type":"textarea","required":false}]'::jsonb, 3),
  ('7.1.2', 'Standard712', 'record', 'standard_record', '/app/sst/estandares/7.1.2', NULL, ARRAY['action','origin','responsible','due_date','verification']::text[], '[{"key":"action","label":"Acción","type":"textarea","required":true},{"key":"origin","label":"Origen","type":"text","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true},{"key":"due_date","label":"Fecha compromiso","type":"date","required":true},{"key":"verification","label":"Verificación","type":"textarea","required":true}]'::jsonb, 3),
  ('7.1.3', 'Standard713', 'record', 'standard_record', '/app/sst/estandares/7.1.3', NULL, ARRAY['action','event','responsible','due_date','verification']::text[], '[{"key":"action","label":"Acción","type":"textarea","required":true},{"key":"event","label":"Evento de origen","type":"text","required":true},{"key":"responsible","label":"Responsable","type":"text","required":true},{"key":"due_date","label":"Fecha compromiso","type":"date","required":true},{"key":"verification","label":"Verificación","type":"textarea","required":true}]'::jsonb, 3),
  ('7.1.4', 'Standard714', 'record', 'standard_record', '/app/sst/estandares/7.1.4', NULL, ARRAY['action','requirement','authority','due_date','status','evidence']::text[], '[{"key":"action","label":"Acción","type":"textarea","required":true},{"key":"requirement","label":"Requerimiento","type":"text","required":true},{"key":"authority","label":"Autoridad","type":"text","required":true},{"key":"due_date","label":"Fecha compromiso","type":"date","required":true},{"key":"status","label":"Estado","type":"select","required":true,"options":["Pendiente","En ejecución","Cerrada"]},{"key":"evidence","label":"Evidencia","type":"textarea","required":true}]'::jsonb, 3)
ON CONFLICT (standard_code) DO UPDATE SET
  component_key = EXCLUDED.component_key,
  workspace_type = EXCLUDED.workspace_type,
  evidence_kind = EXCLUDED.evidence_kind,
  module_path = EXCLUDED.module_path,
  required_fields = EXCLUDED.required_fields,
  field_schema = EXCLUDED.field_schema,
  phase = EXCLUDED.phase,
  is_active = true,
  updated_at = now();

DO $$
BEGIN
  IF (SELECT count(*) FROM sst.standard_workspace_definitions WHERE is_active) <> 60 THEN
    RAISE EXCEPTION 'Se esperaban 60 definiciones de componentes SST';
  END IF;
  IF (SELECT count(DISTINCT component_key) FROM sst.standard_workspace_definitions WHERE is_active) <> 60 THEN
    RAISE EXCEPTION 'Los component_key de los 60 estándares deben ser únicos';
  END IF;
  IF EXISTS (SELECT 1 FROM sst.standard_workspace_definitions d LEFT JOIN sst.standards_catalog s ON s.code = d.standard_code WHERE s.code IS NULL) THEN
    RAISE EXCEPTION 'Hay definiciones sin estándar en el catálogo';
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 7. RLS
-- ----------------------------------------------------------------------------
ALTER TABLE sst.standard_workspace_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.standard_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.standard_record_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.sst_responsibles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.resource_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.resource_allocation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.epp_projection_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.epp_projection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.high_risk_workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.special_measurements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS standard_workspace_definitions_read ON sst.standard_workspace_definitions;
CREATE POLICY standard_workspace_definitions_read ON sst.standard_workspace_definitions
  FOR SELECT USING (app.current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS standard_workspace_definitions_platform_write ON sst.standard_workspace_definitions;
CREATE POLICY standard_workspace_definitions_platform_write ON sst.standard_workspace_definitions
  FOR ALL USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin());

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'standard_records', 'standard_record_history', 'sst_responsibles',
    'resource_allocations', 'resource_allocation_items',
    'epp_projection_runs', 'epp_projection_items',
    'high_risk_workers', 'special_measurements'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON sst.%I', t || '_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.read''))',
      t || '_select', t
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON sst.%I', t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON sst.%I FOR ALL USING (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id)) WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission(''sst.manage'') AND app.tenant_write_allowed(tenant_id))',
      t || '_write', t
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON sst.%I TO app_backend', t);
  END LOOP;
END $$;

GRANT SELECT ON sst.standard_workspace_definitions TO app_backend;

-- ----------------------------------------------------------------------------
-- 8. Triggers de actualización y auditoría
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'standard_workspace_definitions', 'standard_records', 'sst_responsibles',
    'resource_allocations', 'resource_allocation_items',
    'epp_projection_runs', 'high_risk_workers', 'special_measurements'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_touch ON sst.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_touch BEFORE UPDATE ON sst.%I FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at()', t, t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_standard_records_audit ON sst.standard_records;
CREATE TRIGGER trg_standard_records_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.standard_records
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_sst_responsibles_audit ON sst.sst_responsibles;
CREATE TRIGGER trg_sst_responsibles_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.sst_responsibles
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_high_risk_workers_audit ON sst.high_risk_workers;
CREATE TRIGGER trg_high_risk_workers_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.high_risk_workers
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_special_measurements_audit ON sst.special_measurements;
CREATE TRIGGER trg_special_measurements_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.special_measurements
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
