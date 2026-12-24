-- ============================================================================
-- VAMOSTIO · Cumplimiento anual, obligaciones, PESV y Convivencia
-- Motor transversal: plantillas, instancias anuales, evidencias, cierre,
-- alertas internas, casos confidenciales y canal de acoso sexual.
-- ============================================================================
BEGIN;

CREATE SCHEMA IF NOT EXISTS compliance;

-- ---------------------------------------------------------------------------
-- 1. Permisos
-- ---------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('compliance.read', 'compliance', 'read',
   'Ver el tablero, calendario, obligaciones y evidencias del cumplimiento anual.',
   'tenant', true),
  ('compliance.manage', 'compliance', 'manage',
   'Gestionar obligaciones, responsables, estados, evidencias y comentarios del cumplimiento anual.',
   'tenant', true),
  ('compliance.close', 'compliance', 'close',
   'Cerrar la vigencia anual, registrar la radicación y administrar alertas de cumplimiento.',
   'tenant', true),
  ('pesv.manage', 'pesv', 'manage',
   'Gestionar el Plan Estratégico de Seguridad Vial (PESV).',
   'site', true),
  ('convivencia.case.read', 'convivencia', 'case_read',
   'Acceder a los casos confidenciales del Comité de Convivencia Laboral.',
   'tenant', true)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope,
  is_system = EXCLUDED.is_system;

ALTER TABLE core.role_permissions DISABLE TRIGGER trg_role_permissions_validate;

INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, p.permission_code
FROM core.roles r
JOIN (VALUES
  ('company_admin', 'compliance.read'),
  ('company_admin', 'compliance.manage'),
  ('company_admin', 'compliance.close'),
  ('company_admin', 'pesv.manage'),
  ('company_admin', 'convivencia.case.read'),
  ('sst_manager', 'compliance.read'),
  ('sst_manager', 'compliance.manage'),
  ('sst_manager', 'compliance.close'),
  ('sst_manager', 'pesv.manage'),
  ('sst_manager', 'convivencia.case.read'),
  ('hr_manager', 'compliance.read'),
  ('hr_manager', 'compliance.manage'),
  ('th_manager', 'compliance.read'),
  ('th_manager', 'compliance.manage'),
  ('nm_manager', 'compliance.read'),
  ('nm_manager', 'compliance.manage'),
  ('jr_manager', 'compliance.read'),
  ('jr_manager', 'compliance.manage'),
  ('supervisor', 'compliance.read'),
  ('auditor', 'compliance.read'),
  ('national_hr_manager', 'compliance.read'),
  ('national_sst_coordinator', 'compliance.read')
) AS p(role_code, permission_code)
  ON p.role_code = r.code
WHERE r.tenant_id IS NULL
  AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

ALTER TABLE core.role_permissions ENABLE TRIGGER trg_role_permissions_validate;

-- ---------------------------------------------------------------------------
-- 2. Tablas del motor
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS compliance.templates (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code               text NOT NULL UNIQUE,
  area               text NOT NULL CHECK (area IN ('sst','th','nm','jr','convivencia','pesv','general')),
  category           text,
  title              text NOT NULL,
  description        text,
  legal_norm         text,
  legal_article      text,
  legal_url          text,
  source_type        text NOT NULL DEFAULT 'custom'
                     CHECK (source_type IN ('standard','legal','sst','pesv','convivencia','th','nm','jr','general','custom')),
  source_key         text,
  responsible_role   text,
  default_due_month  smallint CHECK (default_due_month BETWEEN 1 AND 12),
  default_due_day    smallint CHECK (default_due_day BETWEEN 1 AND 31),
  recurrence         text NOT NULL DEFAULT 'annual'
                     CHECK (recurrence IN ('annual','monthly','one_time')),
  evidence_hint      text,
  action_path        text,
  steps              jsonb NOT NULL DEFAULT '[]'::jsonb,
  active             boolean NOT NULL DEFAULT true,
  sort_order         integer NOT NULL DEFAULT 0,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS compliance.instances (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  template_id             uuid REFERENCES compliance.templates(id) ON DELETE SET NULL,
  template_code           text NOT NULL DEFAULT '',
  period_key              text NOT NULL DEFAULT '',
  year                    integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  site_id                 uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area                    text NOT NULL CHECK (area IN ('sst','th','nm','jr','convivencia','pesv','general')),
  category                text,
  title                   text NOT NULL,
  description             text,
  legal_norm              text,
  legal_article           text,
  legal_url               text,
  source_type             text NOT NULL DEFAULT 'custom',
  source_key              text,
  action_path             text,
  steps                   jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence_hint           text,
  due_date                date NOT NULL,
  original_due_date       date NOT NULL,
  responsible_user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  responsible_employee_id uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  responsible_name        text,
  status                  text NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','in_progress','done','not_applicable')),
  justification           text,
  notes                   text,
  completed_at            timestamptz,
  completed_by            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS compliance_instances_unique
  ON compliance.instances (
    tenant_id,
    year,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid),
    period_key,
    template_code,
    COALESCE(source_key, '')
  );

CREATE INDEX IF NOT EXISTS idx_compliance_instances_tenant_year
  ON compliance.instances (tenant_id, year, due_date);
CREATE INDEX IF NOT EXISTS idx_compliance_instances_status
  ON compliance.instances (tenant_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_compliance_instances_responsible
  ON compliance.instances (tenant_id, responsible_user_id, responsible_employee_id);

CREATE TABLE IF NOT EXISTS compliance.evidence (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  instance_id     uuid NOT NULL REFERENCES compliance.instances(id) ON DELETE CASCADE,
  file_path       text NOT NULL,
  file_name       text NOT NULL,
  mime_type       text,
  size_bytes      integer CHECK (size_bytes IS NULL OR size_bytes >= 0),
  notes           text,
  uploaded_by     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_compliance_evidence_instance
  ON compliance.evidence (tenant_id, instance_id, created_at DESC);

CREATE TABLE IF NOT EXISTS compliance.activities (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  instance_id     uuid NOT NULL REFERENCES compliance.instances(id) ON DELETE CASCADE,
  kind            text NOT NULL DEFAULT 'comment'
                  CHECK (kind IN ('comment','status','evidence','closure','alert','created')),
  body            text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  author_user_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_compliance_activities_instance
  ON compliance.activities (tenant_id, instance_id, created_at DESC);

CREATE TABLE IF NOT EXISTS compliance.year_closures (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year               integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  status             text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','closed')),
  checklist          jsonb NOT NULL DEFAULT '{}'::jsonb,
  summary            jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes              text,
  closed_at          timestamptz,
  closed_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  radicated_at       date,
  radication_number  text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);

CREATE TABLE IF NOT EXISTS compliance.notification_log (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  instance_id        uuid NOT NULL REFERENCES compliance.instances(id) ON DELETE CASCADE,
  alert_type         text NOT NULL CHECK (alert_type IN ('overdue','due_soon')),
  alert_date         date NOT NULL DEFAULT current_date,
  recipient_user_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
);

CREATE INDEX IF NOT EXISTS idx_compliance_notifications_tenant
  ON compliance.notification_log (tenant_id, alert_date DESC);

CREATE TABLE IF NOT EXISTS compliance.convivencia_cases (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  committee_id    uuid REFERENCES sst.committees(id) ON DELETE SET NULL,
  case_code       text NOT NULL,
  case_type       text NOT NULL DEFAULT 'conflicto'
                  CHECK (case_type IN ('acoso_laboral','conflicto','otro')),
  description     text NOT NULL,
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_followup','closed')),
  opened_at       date NOT NULL DEFAULT current_date,
  closed_at       date,
  assigned_to     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (tenant_id, case_code)
);

CREATE INDEX IF NOT EXISTS idx_compliance_convivencia_cases_tenant
  ON compliance.convivencia_cases (tenant_id, status, opened_at DESC)
  WHERE deleted_at IS NULL;

-- El canal de acoso sexual NO usa el Comité de Convivencia Laboral: es una
-- ruta aparte, confidencial, con acceso restringido a la alta dirección/TH.
CREATE TABLE IF NOT EXISTS compliance.sexual_harassment_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  report_code     text NOT NULL,
  description     text NOT NULL,
  contact_preference text,
  status          text NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_review','closed')),
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, report_code)
);

-- ---------------------------------------------------------------------------
-- 3. Semilla de plantillas no derivadas de estándares
-- ---------------------------------------------------------------------------
INSERT INTO compliance.templates (
  code, area, category, title, description, legal_norm, legal_article,
  legal_url, source_type, source_key, responsible_role, default_due_month,
  default_due_day, recurrence, evidence_hint, action_path, steps, sort_order
)
VALUES
  (
    'convivencia_reunion_mensual', 'convivencia', 'Comité de Convivencia Laboral',
    'Reunión mensual del Comité de Convivencia Laboral',
    'El Comité de Convivencia Laboral debe reunirse mensualmente, analizar los casos y dejar acta con asistencia.',
    'Resolución 3461 de 2025', 'Reuniones y actas del CCL',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=262916',
    'convivencia', 'convivencia-meeting', 'sst_manager', NULL, NULL, 'monthly',
    'Acta firmada con quórum, asistentes y decisiones del mes.',
    '/app/convivencia',
    '["Convoca a los miembros del Comité de Convivencia Laboral.","Registra la reunión con quórum, temas y conclusiones.","Adjunta el acta firmada y cierra la obligación."]'::jsonb,
    10
  ),
  (
    'pesv_reporte_anual', 'pesv', 'Seguridad vial',
    'Reporte y actualización del PESV',
    'Revisa, actualiza y reporta el Plan Estratégico de Seguridad Vial y su plan de acción anual.',
    'Decreto 1252 de 2021 y Resolución 40595 de 2022', 'Metodología PESV',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv', 'pesv-report', 'sst_manager', 1, 6, 'annual',
    'PESV aprobado, plan de acción, indicadores y evidencia de reporte.',
    '/app/pesv',
    '["Revisa el PESV vigente y el plan de acción anual.","Actualiza responsable, actividades, indicadores y presupuesto.","Adjunta el PESV aprobado y registra el reporte."]'::jsonb,
    20
  ),
  (
    'sst_autoevaluacion_reporte', 'sst', 'Cumplimiento normativo',
    'Reporte anual de autoevaluación y plan de mejoramiento',
    'Registra la autoevaluación de estándares mínimos y el plan de mejoramiento en el SGRL cuando aplique.',
    'Resolución 0312 de 2019 y Circular 027 de 2026', 'Artículo 28 y reporte de autoevaluación',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'sst', 'sst-self-assessment-report', 'sst_manager', 7, 31, 'annual',
    'Formato oficial 0312, plan de mejoramiento y radicado del reporte.',
    '/app/sst/cumplimiento/mapa',
    '["Confirma la autoevaluación del año y exporta el formato oficial.","Revisa el plan de mejoramiento si el resultado es crítico o moderadamente aceptable.","Registra el radicado en el SGRL y adjunta el soporte."]'::jsonb,
    30
  ),
  (
    'th_cuota_discapacidad', 'th', 'Inclusión laboral',
    'Verificación de cuota de inclusión de personas con discapacidad',
    'Revisa la cuota de inclusión laboral de personas con discapacidad y conserva el soporte del cumplimiento.',
    'Ley 361 de 1997 y Ley 1618 de 2013', 'Inclusión laboral y ajustes razonables',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'th', 'th-disability-quota', 'th_manager', 3, 31, 'annual',
    'Nómina o reporte de planta, certificados de discapacidad y ajustes razonables.',
    '/app/colaboradores',
    '["Calcula la cuota aplicable según el número de trabajadores.","Verifica los certificados y la vinculación de personas con discapacidad.","Guarda la evidencia y define acciones si hay brecha."]'::jsonb,
    40
  ),
  (
    'th_cuota_aprendices', 'th', 'Formación',
    'Verificación de cuota de aprendices',
    'Revisa la cuota de aprendices y el cumplimiento de vinculación o monetización cuando aplique.',
    'Ley 789 de 2002 y Decreto 1072 de 2015', 'Contrato de aprendizaje',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'th', 'th-apprentice-quota', 'th_manager', 3, 31, 'annual',
    'Certificados de aprendices, contratos de aprendizaje o soporte de monetización.',
    '/app/colaboradores',
    '["Calcula la cuota de aprendices aplicable.","Verifica contratos de aprendizaje vigentes o la monetización.","Adjunta soportes y registra el resultado."]'::jsonb,
    50
  ),
  (
    'th_reglamento_acuse', 'th', 'Reglamento interno',
    'Reglamento interno de trabajo y acuse de recibo',
    'Revisa la vigencia del reglamento interno y conserva la evidencia de divulgación y acuse.',
    'Código Sustantivo del Trabajo', 'Reglamento interno de trabajo',
    'https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html',
    'th', 'th-internal-regulation', 'th_manager', 4, 30, 'annual',
    'Reglamento aprobado y publicado, acuses o constancia de divulgación.',
    '/app/configuracion',
    '["Revisa si el reglamento interno está actualizado.","Verifica la divulgación y los acuses de recibo.","Adjunta la evidencia y registra observaciones."]'::jsonb,
    60
  ),
  (
    'nm_parametros_vigencia', 'nm', 'Nómina',
    'Actualización de parámetros de nómina y seguridad social',
    'Verifica salario mínimo, auxilio de transporte, aportes y parámetros de liquidación con su fecha de vigencia.',
    'Ley 100 de 1993 y Código Sustantivo del Trabajo', 'Parámetros de nómina',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'nm', 'nm-parameters', 'nm_manager', 1, 15, 'annual',
    'Captura de parámetros vigentes, fuentes oficiales y fecha de aplicación.',
    '/app/nomina',
    '["Confirma los parámetros legales del año y su fecha de vigencia.","Actualiza la parametrización de nómina.","Guarda la evidencia y comunica los cambios."]'::jsonb,
    70
  ),
  (
    'nm_calendario_pagos', 'nm', 'Nómina',
    'Calendario de pagos y aportes',
    'Publica y comunica el calendario anual de pagos de nómina y aportes a la seguridad social.',
    'Código Sustantivo del Trabajo y Ley 100 de 1993', 'Pagos y aportes',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'nm', 'nm-payment-calendar', 'nm_manager', 1, 20, 'annual',
    'Calendario aprobado y evidencia de comunicación.',
    '/app/nomina',
    '["Elabora el calendario de pagos y aportes del año.","Aprueba y comunica el calendario a los colaboradores.","Adjunta la evidencia."]'::jsonb,
    80
  )
ON CONFLICT (code) DO UPDATE SET
  area = EXCLUDED.area,
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  legal_norm = EXCLUDED.legal_norm,
  legal_article = EXCLUDED.legal_article,
  legal_url = EXCLUDED.legal_url,
  source_type = EXCLUDED.source_type,
  source_key = EXCLUDED.source_key,
  responsible_role = EXCLUDED.responsible_role,
  default_due_month = EXCLUDED.default_due_month,
  default_due_day = EXCLUDED.default_due_day,
  recurrence = EXCLUDED.recurrence,
  evidence_hint = EXCLUDED.evidence_hint,
  action_path = EXCLUDED.action_path,
  steps = EXCLUDED.steps,
  sort_order = EXCLUDED.sort_order,
  active = true,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 4. Funciones de materialización y alertas
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.compliance_materialize_year(
  p_tenant_id uuid,
  p_year integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rec record;
  v_month integer;
  v_day integer;
  v_last_day integer;
  v_due date;
  v_status text;
  v_justification text;
  v_completed_at timestamptz;
  v_title text;
  v_period_key text;
  v_count integer := 0;
  v_assessment text;
  v_month_names text[] := ARRAY['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
BEGIN
  IF p_tenant_id IS NULL OR p_year IS NULL THEN
    RETURN 0;
  END IF;

  -- Plantillas anuales activas.
  FOR rec IN
    SELECT * FROM compliance.templates t
     WHERE t.active AND t.recurrence = 'annual'
     ORDER BY t.sort_order, t.code
  LOOP
    v_month := COALESCE(rec.default_due_month, 12);
    v_day := COALESCE(rec.default_due_day, 31);
    v_last_day := EXTRACT(DAY FROM (date_trunc('month', make_date(p_year, v_month, 1)) + INTERVAL '1 month - 1 day'))::integer;
    v_due := make_date(p_year, v_month, LEAST(v_day, v_last_day));
    INSERT INTO compliance.instances (
      tenant_id, template_id, template_code, period_key, year, area, category,
      title, description, legal_norm, legal_article, legal_url, source_type,
      source_key, action_path, steps, evidence_hint, due_date, original_due_date,
      responsible_name, status, justification
    ) VALUES (
      p_tenant_id, rec.id, rec.code, '', p_year, rec.area, rec.category,
      rec.title, rec.description, rec.legal_norm, rec.legal_article, rec.legal_url,
      rec.source_type, rec.source_key, rec.action_path, COALESCE(rec.steps, '[]'::jsonb),
      rec.evidence_hint, v_due, v_due, rec.responsible_role, 'pending', NULL
    )
    ON CONFLICT DO NOTHING;
    IF FOUND THEN
      v_count := v_count + 1;
      INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, author_user_id)
      SELECT p_tenant_id, i.id, 'created', 'Obligación materializada para la vigencia ' || p_year, NULL
        FROM compliance.instances i
       WHERE i.tenant_id = p_tenant_id AND i.year = p_year AND i.template_code = rec.code
         AND i.period_key = ''
       ORDER BY i.created_at DESC LIMIT 1;
    END IF;
  END LOOP;

  -- Plantillas mensuales activas (por ejemplo, reunión mensual del CCL).
  FOR rec IN
    SELECT * FROM compliance.templates t
     WHERE t.active AND t.recurrence = 'monthly'
     ORDER BY t.sort_order, t.code
  LOOP
    FOR v_month IN 1..12 LOOP
      v_last_day := EXTRACT(DAY FROM (date_trunc('month', make_date(p_year, v_month, 1)) + INTERVAL '1 month - 1 day'))::integer;
      v_due := make_date(p_year, v_month, LEAST(COALESCE(rec.default_due_day, v_last_day), v_last_day));
      v_period_key := to_char(make_date(p_year, v_month, 1), 'YYYY-MM');
      v_title := rec.title || ' · ' || v_month_names[v_month];
      INSERT INTO compliance.instances (
        tenant_id, template_id, template_code, period_key, year, area, category,
        title, description, legal_norm, legal_article, legal_url, source_type,
        source_key, action_path, steps, evidence_hint, due_date, original_due_date,
        responsible_name, status
      ) VALUES (
        p_tenant_id, rec.id, rec.code, v_period_key, p_year, rec.area, rec.category,
        v_title, rec.description, rec.legal_norm, rec.legal_article, rec.legal_url,
        rec.source_type, rec.source_key, rec.action_path, COALESCE(rec.steps, '[]'::jsonb),
        rec.evidence_hint, v_due, v_due, rec.responsible_role, 'pending'
      )
      ON CONFLICT DO NOTHING;
      IF FOUND THEN
        v_count := v_count + 1;
        INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, author_user_id)
        SELECT p_tenant_id, i.id, 'created', 'Obligación mensual materializada para ' || v_period_key, NULL
          FROM compliance.instances i
         WHERE i.tenant_id = p_tenant_id AND i.year = p_year
           AND i.template_code = rec.code AND i.period_key = v_period_key
         ORDER BY i.created_at DESC LIMIT 1;
      END IF;
    END LOOP;
  END LOOP;

  -- Estándares aplicables de la autoevaluación del año (o los 60 por defecto).
  FOR rec IN
    SELECT sc.code, sc.title, sc.description,
           COALESCE(sai.status::text, 'pending') AS assessment_status,
           sai.is_applicable
      FROM sst.standards_catalog sc
      LEFT JOIN sst.self_assessments sa
        ON sa.tenant_id = p_tenant_id AND sa.year = p_year
      LEFT JOIN sst.self_assessment_items sai
        ON sai.assessment_id = sa.id AND sai.standard_id = sc.id
     WHERE sc.deleted_at IS NULL
       AND COALESCE(sai.is_applicable, sc.std_set_large) = true
     ORDER BY sc.code
  LOOP
    IF LEFT(rec.code, 1) IN ('1','2') THEN
      v_month := 3; v_day := 31;
    ELSIF LEFT(rec.code, 1) IN ('3','4','5') THEN
      v_month := 9; v_day := 30;
    ELSIF LEFT(rec.code, 1) = '6' THEN
      v_month := 11; v_day := 30;
    ELSE
      v_month := 12; v_day := 15;
    END IF;
    v_last_day := EXTRACT(DAY FROM (date_trunc('month', make_date(p_year, v_month, 1)) + INTERVAL '1 month - 1 day'))::integer;
    v_due := make_date(p_year, v_month, LEAST(v_day, v_last_day));
    v_status := 'pending';
    v_justification := NULL;
    v_completed_at := NULL;
    IF p_year <= EXTRACT(YEAR FROM CURRENT_DATE)::integer THEN
      IF rec.assessment_status = 'compliant' THEN
        v_status := 'done';
        v_completed_at := now();
      ELSIF rec.assessment_status = 'not_applicable' THEN
        v_status := 'not_applicable';
        v_justification := 'Estándar no aplica según la autoevaluación del año.';
      END IF;
    END IF;
    INSERT INTO compliance.instances (
      tenant_id, template_code, period_key, year, area, category, title, description,
      legal_norm, legal_article, legal_url, source_type, source_key, action_path,
      steps, evidence_hint, due_date, original_due_date, responsible_name, status,
      justification, completed_at
    ) VALUES (
      p_tenant_id, 'standard:' || rec.code, '', p_year, 'sst', 'Estándar mínimo',
      rec.code || ' · ' || rec.title, rec.description,
      'Resolución 0312 de 2019', 'Estándar ' || rec.code,
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
      'standard', rec.code, '/app/sst/cumplimiento/estandares/' || rec.code || '?tab=registro',
      '["Revisa qué exige el estándar y su criterio de verificación.","Completa el registro y adjunta la evidencia.","Verifica el estado en la autoevaluación."]'::jsonb,
      rec.description, v_due, v_due, 'Responsable SST', v_status, v_justification, v_completed_at
    )
    ON CONFLICT DO NOTHING;
    IF FOUND THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION app.compliance_sync_alerts(p_tenant_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rec record;
  v_user uuid;
  v_kind text;
  v_title text;
  v_message text;
  v_log uuid;
  v_inserted integer := 0;
  v_days integer;
BEGIN
  FOR rec IN
    SELECT i.id, i.tenant_id, i.title, i.area, i.due_date, i.responsible_user_id,
           i.responsible_employee_id, e.user_id AS employee_user_id
      FROM compliance.instances i
      LEFT JOIN hr.employees e ON e.id = i.responsible_employee_id
     WHERE i.status IN ('pending', 'in_progress')
       AND i.due_date <= CURRENT_DATE + 15
       AND i.year >= EXTRACT(YEAR FROM CURRENT_DATE)::integer - 1
       AND (p_tenant_id IS NULL OR i.tenant_id = p_tenant_id)
  LOOP
    v_days := rec.due_date - CURRENT_DATE;
    v_kind := CASE WHEN v_days < 0 THEN 'overdue' ELSE 'due_soon' END;
    -- En convivencia no se exponen casos ni nombres en notificaciones.
    v_title := CASE WHEN rec.area = 'convivencia'
                    THEN 'Obligación de convivencia pendiente'
                    ELSE rec.title END;
    v_message := CASE WHEN v_days < 0
                      THEN 'Venció el ' || to_char(rec.due_date, 'DD/MM/YYYY') || '. Ingresa a Cumplimiento anual para gestionarla.'
                      ELSE 'Vence el ' || to_char(rec.due_date, 'DD/MM/YYYY') || '. Ingresa a Cumplimiento anual para gestionarla.' END;
    v_user := COALESCE(rec.responsible_user_id, rec.employee_user_id);
    IF v_user IS NOT NULL THEN
      v_log := NULL;
      INSERT INTO compliance.notification_log (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
      VALUES (rec.tenant_id, rec.id, v_kind, CURRENT_DATE, v_user)
      ON CONFLICT (tenant_id, instance_id, alert_type, alert_date, recipient_user_id) DO NOTHING
      RETURNING id INTO v_log;
      IF v_log IS NOT NULL THEN
        INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
        VALUES (rec.tenant_id, v_user, 'compliance.' || v_kind, v_title, v_message, 'compliance_instance', rec.id);
        v_inserted := v_inserted + 1;
      END IF;
    ELSE
      FOR v_user IN
        SELECT DISTINCT m.user_id
          FROM core.memberships m
          JOIN core.membership_roles mr ON mr.membership_id = m.id
          JOIN core.role_permissions rp ON rp.role_id = mr.role_id
         WHERE m.tenant_id = rec.tenant_id
           AND m.status = 'active'
           AND m.deleted_at IS NULL
           AND rp.permission_code = 'compliance.manage'
           AND m.user_id IS NOT NULL
      LOOP
        v_log := NULL;
        INSERT INTO compliance.notification_log (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
        VALUES (rec.tenant_id, rec.id, v_kind, CURRENT_DATE, v_user)
        ON CONFLICT (tenant_id, instance_id, alert_type, alert_date, recipient_user_id) DO NOTHING
        RETURNING id INTO v_log;
        IF v_log IS NOT NULL THEN
          INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
          VALUES (rec.tenant_id, v_user, 'compliance.' || v_kind, v_title, v_message, 'compliance_instance', rec.id);
          v_inserted := v_inserted + 1;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
  RETURN v_inserted;
END;
$$;

CREATE OR REPLACE FUNCTION app.compliance_notify_confidential_report(
  p_tenant_id uuid,
  p_report_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer := 0;
  v_user uuid;
BEGIN
  FOR v_user IN
    SELECT DISTINCT m.user_id
      FROM core.memberships m
      JOIN core.membership_roles mr ON mr.membership_id = m.id
      JOIN core.role_permissions rp ON rp.role_id = mr.role_id
     WHERE m.tenant_id = p_tenant_id
       AND m.status = 'active'
       AND m.deleted_at IS NULL
       AND rp.permission_code = 'compliance.close'
       AND m.user_id IS NOT NULL
  LOOP
    INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
    VALUES (
      p_tenant_id, v_user, 'compliance.confidential_report',
      'Nuevo reporte confidencial de acoso sexual',
      'Ingresa al canal confidencial de Convivencia para revisar el reporte. No se incluyen nombres en esta notificación.',
      'sexual_harassment_report', p_report_id
    );
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION app.can_access_convivencia_cases()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    EXISTS (
      SELECT 1
        FROM sst.committee_members cm
        JOIN sst.committees c ON c.id = cm.committee_id
       WHERE cm.tenant_id = app.current_tenant_id()
         AND cm.employee_id = app.current_employee_id()
         AND cm.is_active = true
         AND c.type = 'convivencia'::sst.committee_type
         AND c.deleted_at IS NULL
    )
    OR (
      app.has_permission('convivencia.case.read')
      AND (app.has_permission('sst.manage') OR app.has_permission('compliance.close'))
    );
$$;

-- ---------------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE compliance.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.year_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.convivencia_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance.sexual_harassment_reports ENABLE ROW LEVEL SECURITY;

-- Plantillas: catálogo global. Lectura para autenticados; escritura solo superadmin.
DROP POLICY IF EXISTS compliance_templates_read ON compliance.templates;
CREATE POLICY compliance_templates_read ON compliance.templates
  FOR SELECT USING (active = true OR app.is_platform_admin());
DROP POLICY IF EXISTS compliance_templates_admin_write ON compliance.templates;
CREATE POLICY compliance_templates_admin_write ON compliance.templates
  FOR ALL USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

-- Instancias: lectura por permiso o por asignación propia; escritura por manage/close.
DROP POLICY IF EXISTS compliance_instances_select ON compliance.instances;
CREATE POLICY compliance_instances_select ON compliance.instances
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('compliance.read')
      OR responsible_user_id = app.current_user_id()
      OR responsible_employee_id = app.current_employee_id()
    )
  );
DROP POLICY IF EXISTS compliance_instances_insert ON compliance.instances;
CREATE POLICY compliance_instances_insert ON compliance.instances
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('compliance.manage') OR app.has_permission('compliance.close'))
  );
DROP POLICY IF EXISTS compliance_instances_update ON compliance.instances;
CREATE POLICY compliance_instances_update ON compliance.instances
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('compliance.manage') OR app.has_permission('compliance.close'))
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('compliance.manage') OR app.has_permission('compliance.close'))
  );
DROP POLICY IF EXISTS compliance_instances_delete ON compliance.instances;
CREATE POLICY compliance_instances_delete ON compliance.instances
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('compliance.manage')
  );

-- Evidencias y actividades: visibles si la instancia es visible.
DROP POLICY IF EXISTS compliance_evidence_select ON compliance.evidence;
CREATE POLICY compliance_evidence_select ON compliance.evidence
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM compliance.instances i
       WHERE i.id = compliance.evidence.instance_id
         AND i.tenant_id = compliance.evidence.tenant_id
    )
  );
DROP POLICY IF EXISTS compliance_evidence_insert ON compliance.evidence;
CREATE POLICY compliance_evidence_insert ON compliance.evidence
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM compliance.instances i
       WHERE i.id = compliance.evidence.instance_id
         AND i.tenant_id = compliance.evidence.tenant_id
    )
  );

DROP POLICY IF EXISTS compliance_activities_select ON compliance.activities;
CREATE POLICY compliance_activities_select ON compliance.activities
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM compliance.instances i
       WHERE i.id = compliance.activities.instance_id
         AND i.tenant_id = compliance.activities.tenant_id
    )
  );
DROP POLICY IF EXISTS compliance_activities_insert ON compliance.activities;
CREATE POLICY compliance_activities_insert ON compliance.activities
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM compliance.instances i
       WHERE i.id = compliance.activities.instance_id
         AND i.tenant_id = compliance.activities.tenant_id
    )
  );

-- Cierres anuales.
DROP POLICY IF EXISTS compliance_year_closures_select ON compliance.year_closures;
CREATE POLICY compliance_year_closures_select ON compliance.year_closures
  FOR SELECT USING (
    tenant_id = app.current_tenant_id() AND app.has_permission('compliance.read')
  );
DROP POLICY IF EXISTS compliance_year_closures_write ON compliance.year_closures;
CREATE POLICY compliance_year_closures_write ON compliance.year_closures
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('compliance.close')
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('compliance.close')
  );

-- Bitácora de alertas: solo lectura para quien puede leer cumplimiento.
DROP POLICY IF EXISTS compliance_notification_log_select ON compliance.notification_log;
CREATE POLICY compliance_notification_log_select ON compliance.notification_log
  FOR SELECT USING (
    tenant_id = app.current_tenant_id() AND app.has_permission('compliance.read')
  );

-- Casos confidenciales de convivencia: solo miembros activos del comité o
-- líderes SST con convivencia.case.read. No hay permiso general de lectura.
DROP POLICY IF EXISTS compliance_convivencia_cases_select ON compliance.convivencia_cases;
CREATE POLICY compliance_convivencia_cases_select ON compliance.convivencia_cases
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND app.can_access_convivencia_cases()
  );
DROP POLICY IF EXISTS compliance_convivencia_cases_write ON compliance.convivencia_cases;
CREATE POLICY compliance_convivencia_cases_write ON compliance.convivencia_cases
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.can_access_convivencia_cases()
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.can_access_convivencia_cases()
  );

-- Reportes de acoso sexual: cualquier miembro autenticado puede insertar;
-- solo el creador o líderes con compliance.close pueden consultar.
DROP POLICY IF EXISTS compliance_sexual_harassment_insert ON compliance.sexual_harassment_reports;
CREATE POLICY compliance_sexual_harassment_insert ON compliance.sexual_harassment_reports
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.current_user_id() IS NOT NULL
  );
DROP POLICY IF EXISTS compliance_sexual_harassment_select ON compliance.sexual_harassment_reports;
CREATE POLICY compliance_sexual_harassment_select ON compliance.sexual_harassment_reports
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (created_by = app.current_user_id() OR app.has_permission('compliance.close'))
  );

-- ---------------------------------------------------------------------------
-- 6. Programación de alertas (pg_cron si está disponible)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vamostio_compliance_alerts') THEN
      PERFORM cron.unschedule('vamostio_compliance_alerts');
    END IF;
    PERFORM cron.schedule(
      'vamostio_compliance_alerts',
      '0 12 * * *',
      'SELECT app.compliance_sync_alerts(NULL);'
    );
    RAISE NOTICE 'Job vamostio_compliance_alerts programado a las 12:00 UTC.';
  ELSE
    RAISE NOTICE 'pg_cron no está disponible; el backend ejecutará la sincronización periódica.';
  END IF;
EXCEPTION
  WHEN undefined_table OR undefined_function OR insufficient_privilege THEN
    RAISE NOTICE 'No se pudo programar el job de alertas de cumplimiento: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Grants para el rol de la API (las RLS siguen aplicando con contexto)
-- ---------------------------------------------------------------------------
GRANT USAGE ON SCHEMA compliance TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA compliance TO app_backend;
GRANT EXECUTE ON FUNCTION app.compliance_materialize_year(uuid, integer) TO app_backend;
GRANT EXECUTE ON FUNCTION app.compliance_sync_alerts(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.compliance_notify_confidential_report(uuid, uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.can_access_convivencia_cases() TO app_backend;

COMMIT;
