-- ============================================================================
-- VAMOSTIO — Campaña guiada y obligaciones mensuales SST
-- Misiones de inicio, ronda mensual de inspecciones y progreso tipo aventura.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Plantillas de misión
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.mission_templates (
  code          text PRIMARY KEY,
  title         text NOT NULL,
  description   text,
  stage         text NOT NULL CHECK (stage IN ('onboarding', 'monthly', 'milestone')),
  category      text NOT NULL DEFAULT 'general',
  target_type   text NOT NULL DEFAULT 'manual',
  target_value  text,
  action_path   text,
  icon          text,
  standard_codes text[] NOT NULL DEFAULT '{}',
  xp            integer NOT NULL DEFAULT 10 CHECK (xp >= 0),
  sort_order    integer NOT NULL DEFAULT 0,
  recurrence    text NOT NULL DEFAULT 'monthly'
                CHECK (recurrence IN ('once', 'monthly')),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 2. Misiones por empresa y periodo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.missions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  template_code   text NOT NULL REFERENCES sst.mission_templates(code) ON DELETE CASCADE,
  period_year     integer NOT NULL DEFAULT 0,
  period_month    integer NOT NULL DEFAULT 0 CHECK (period_month BETWEEN 0 AND 12),
  stage           text NOT NULL,
  category        text NOT NULL,
  target_type     text NOT NULL DEFAULT 'manual',
  target_value    text,
  title           text NOT NULL,
  description     text,
  standard_codes  text[] NOT NULL DEFAULT '{}',
  action_path     text,
  icon            text,
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'in_progress', 'completed', 'not_applicable', 'overdue')),
  progress        integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  target_count    integer NOT NULL DEFAULT 0 CHECK (target_count >= 0),
  completed_count integer NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  xp              integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  due_date        date,
  assigned_to     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  completed_at    timestamptz,
  completed_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  evidence_path   text,
  evidence_name   text,
  notes           text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, template_code, period_year, period_month)
);

CREATE INDEX IF NOT EXISTS idx_missions_tenant_period
  ON sst.missions (tenant_id, period_year, period_month, status);
CREATE INDEX IF NOT EXISTS idx_missions_tenant_stage
  ON sst.missions (tenant_id, stage, status);

-- ---------------------------------------------------------------------------
-- 3. Progreso de la campaña
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.mission_progress (
  tenant_id             uuid PRIMARY KEY REFERENCES core.tenants(id) ON DELETE CASCADE,
  xp                    integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level                 integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  streak                integer NOT NULL DEFAULT 0 CHECK (streak >= 0),
  last_completed_period text,
  badges                jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at            timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 4. RLS, permisos y triggers
-- ---------------------------------------------------------------------------
ALTER TABLE sst.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.mission_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS missions_read ON sst.missions;
CREATE POLICY missions_read ON sst.missions
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS missions_write ON sst.missions;
CREATE POLICY missions_write ON sst.missions
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS mission_progress_read ON sst.mission_progress;
CREATE POLICY mission_progress_read ON sst.mission_progress
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS mission_progress_write ON sst.mission_progress;
CREATE POLICY mission_progress_write ON sst.mission_progress
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT ON sst.mission_templates TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.missions TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.mission_progress TO app_backend;

DROP TRIGGER IF EXISTS trg_mission_templates_touch ON sst.mission_templates;
CREATE TRIGGER trg_mission_templates_touch
  BEFORE UPDATE ON sst.mission_templates
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_missions_touch ON sst.missions;
CREATE TRIGGER trg_missions_touch
  BEFORE UPDATE ON sst.missions
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Plantillas iniciales
-- ---------------------------------------------------------------------------
INSERT INTO sst.mission_templates
  (code, title, description, stage, category, target_type, target_value,
   action_path, icon, standard_codes, xp, sort_order, recurrence)
VALUES
  -- Acto 0: fundación
  ('onboarding.profile', 'Completa el perfil de tu empresa',
   'Nombre comercial, razón social, NIT y datos de contacto listos para el SG-SST.',
   'onboarding', 'general', 'tenant_profile', NULL,
   '/app/configuracion', 'building', '{}', 20, 10, 'once'),
  ('onboarding.people', 'Registra a tu primer colaborador',
   'Sin personas no hay SG-SST. Carga al menos un colaborador activo.',
   'onboarding', 'general', 'employees', NULL,
   '/app/colaboradores', 'users', '{}', 20, 20, 'once'),
  ('onboarding.responsible', 'Designa al responsable SST',
   'Registra la designación, licencia y curso de 50 horas del responsable.',
   'onboarding', 'general', 'responsible', NULL,
   '/app/sst/cumplimiento/estandares/1.1.1?tab=registro', 'shield', ARRAY['1.1.1'], 30, 30, 'once'),
  ('onboarding.affiliations', 'Pon al día las afiliaciones',
   'EPS, ARL, pensión y caja de compensación de tus colaboradores.',
   'onboarding', 'general', 'affiliations', NULL,
   '/app/afiliaciones', 'id-card', ARRAY['1.1.4'], 30, 40, 'once'),
  ('onboarding.policy', 'Publica la política SST',
   'Política firmada, publicada y divulgada a todos los colaboradores.',
   'onboarding', 'general', 'policy', NULL,
   '/app/sst/direccion/politica', 'file-text', ARRAY['2.1.1'], 30, 50, 'once'),
  ('onboarding.committees', 'Conforma los comités',
   'COPASST y Comité de Convivencia con integrantes y actas.',
   'onboarding', 'general', 'committees', NULL,
   '/app/sst/personas/comites', 'users-round', ARRAY['1.1.6', '1.1.8'], 30, 60, 'once'),
  ('onboarding.risk', 'Completa la matriz GTC 45',
   'Identifica peligros, valora riesgos y define controles.',
   'onboarding', 'general', 'risk', NULL,
   '/app/sst/riesgos', 'alert-triangle', ARRAY['4.1.2', '4.2.1'], 40, 70, 'once'),
  ('onboarding.emo', 'Registra los EMO',
   'Carga los exámenes médicos ocupacionales y sus recomendaciones.',
   'onboarding', 'general', 'emo', NULL,
   '/app/sst/salud/emo', 'heart-pulse', ARRAY['3.1.4'], 30, 80, 'once'),
  ('onboarding.epp', 'Entrega el EPP',
   'Registra la entrega de EPP y el comprobante del trabajador.',
   'onboarding', 'general', 'epp', NULL,
   '/app/sst/operacion/entrega-epp', 'helmet', ARRAY['4.2.6'], 30, 90, 'once'),

  -- Acto 3: ronda mensual de inspecciones
  ('monthly.inspection.botiquines', 'Inspeccionar botiquines',
   'Revisa stock, vencimientos, faltantes, aseo, acceso y señalización.',
   'monthly', 'inspection', 'equipment_category', 'botiquin|botiquín',
   '/app/sst/inspecciones?type=botiquines', 'briefcase-medical', ARRAY['4.2.4'], 15, 10, 'monthly'),
  ('monthly.inspection.extintores', 'Inspeccionar extintores',
   'Presión, precinto, pasador, manguera, boquilla, acceso y recarga.',
   'monthly', 'inspection', 'equipment_category', 'extintor',
   '/app/sst/inspecciones?type=extintores', 'fire-extinguisher', ARRAY['4.2.4'], 15, 20, 'monthly'),
  ('monthly.inspection.gabinetes', 'Inspeccionar gabinetes e hidrantes',
   'Acceso, manguera, boquilla, válvula, fugas y señalización.',
   'monthly', 'inspection', 'equipment_category', 'gabinete|hidrante|manguera',
   '/app/sst/inspecciones?type=gabinetes', 'droplets', ARRAY['4.2.4'], 15, 30, 'monthly'),
  ('monthly.inspection.areas', 'Inspeccionar áreas',
   'Orden y aseo, iluminación, eléctrico, rutas, químicos, residuos y guardas.',
   'monthly', 'inspection', 'area_inspection', NULL,
   '/app/sst/inspecciones?type=areas', 'building-2', ARRAY['3.1.8', '3.1.9', '4.2.4'], 15, 40, 'monthly'),

  -- Acto 3: obligaciones mensuales
  ('monthly.affiliations', 'Revisar afiliaciones y novedades',
   'Confirma que no haya afiliaciones pendientes o desafiliaciones vencidas.',
   'monthly', 'general', 'manual', NULL,
   '/app/afiliaciones', 'id-card', ARRAY['1.1.4'], 10, 50, 'monthly'),
  ('monthly.emo', 'Revisar EMO pendientes',
   'Examina vencimientos, exámenes pendientes y restricciones activas.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/salud/emo', 'heart-pulse', ARRAY['3.1.4', '3.1.6'], 10, 60, 'monthly'),
  ('monthly.epp', 'Revisar EPP pendiente',
   'Entregas, stock, inspecciones de EPP especial y reposiciones.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/operacion/epp?tab=deliveries', 'helmet', ARRAY['4.2.6'], 10, 70, 'monthly'),
  ('monthly.documents', 'Revisar vencimientos documentales',
   'Contratos, cursos, licencias, certificados y soportes por vencer.',
   'monthly', 'general', 'manual', NULL,
   '/app/vencimientos', 'calendar-clock', ARRAY['2.5.1'], 10, 80, 'monthly'),
  ('monthly.committees', 'Reunión de comités',
   'Registra la reunión, los temas y los compromisos del mes.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/personas/comites', 'users-round', ARRAY['1.1.6', '1.1.8'], 10, 90, 'monthly'),
  ('monthly.training', 'Capacitación del mes',
   'Ejecuta la actividad de capacitación o inducción programada.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/cumplimiento/estandares/1.2.1?tab=registro', 'graduation-cap', ARRAY['1.2.1', '1.2.2'], 10, 100, 'monthly'),
  ('monthly.indicators', 'Actualizar indicadores',
   'Revisa accidentalidad, enfermedad laboral y ausentismo del mes.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/cumplimiento/mediciones', 'chart-line', ARRAY['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6'], 10, 110, 'monthly'),
  ('monthly.improvement', 'Cerrar acciones de mejora',
   'Revisa acciones correctivas, preventivas y compromisos abiertos.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/mejora', 'list-checks', ARRAY['7.1.1', '7.1.2', '7.1.3', '7.1.4'], 10, 120, 'monthly'),
  ('monthly.environment', 'Revisar agua potable, residuos y bienestar',
   'Verifica agua potable, eliminación de residuos y la actividad de estilo de vida saludable.',
   'monthly', 'general', 'manual', NULL,
   '/app/sst/entorno-saludable', 'droplets', ARRAY['3.1.8', '3.1.9'], 10, 130, 'monthly')
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  stage = EXCLUDED.stage,
  category = EXCLUDED.category,
  target_type = EXCLUDED.target_type,
  target_value = EXCLUDED.target_value,
  action_path = EXCLUDED.action_path,
  icon = EXCLUDED.icon,
  standard_codes = EXCLUDED.standard_codes,
  xp = EXCLUDED.xp,
  sort_order = EXCLUDED.sort_order,
  recurrence = EXCLUDED.recurrence,
  updated_at = now();

COMMIT;
