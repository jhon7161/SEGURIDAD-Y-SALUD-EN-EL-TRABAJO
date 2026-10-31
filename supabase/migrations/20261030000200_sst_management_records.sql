-- ============================================================================
-- VAMOSTIO · Gestión SST: planes, programas, inspecciones y mejora
-- Registros transversales que justifican los estándares sin módulo dedicado.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Registros de gestión
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.management_records (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id                   uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  record_type               text NOT NULL CHECK (record_type IN (
    'capacitacion', 'plan_anual', 'objetivo', 'evaluacion_inicial',
    'matriz_legal', 'archivo', 'rendicion', 'comunicacion', 'compra',
    'proveedor', 'gestion_cambio', 'bienestar', 'inspeccion',
    'mantenimiento', 'procedimiento', 'atel', 'indicador', 'emergencia',
    'brigada', 'auditoria', 'revision_direccion', 'mejora', 'otro'
  )),
  standard_codes            text[] NOT NULL DEFAULT '{}',
  title                     text NOT NULL,
  description               text,
  responsible_user_id       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  responsible_employee_id   uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  start_date                date,
  due_date                  date,
  status                    text NOT NULL DEFAULT 'planned' CHECK (status IN (
    'planned', 'in_progress', 'completed', 'verified', 'cancelled'
  )),
  progress                  smallint NOT NULL DEFAULT 0
                            CHECK (progress BETWEEN 0 AND 100),
  evidence_path             text,
  evidence_name             text,
  signed_date               date,
  metadata                  jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by                uuid REFERENCES auth.users(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  deleted_at                timestamptz,
  CHECK (length(btrim(title)) >= 3),
  CHECK (due_date IS NULL OR start_date IS NULL OR due_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_management_records_tenant
  ON sst.management_records (tenant_id, record_type, status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_management_records_site
  ON sst.management_records (tenant_id, site_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_management_records_standards
  ON sst.management_records USING gin (standard_codes)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. RLS, permisos y auditoría
-- ---------------------------------------------------------------------------
ALTER TABLE sst.management_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS management_records_read ON sst.management_records;
CREATE POLICY management_records_read ON sst.management_records
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS management_records_write ON sst.management_records;
CREATE POLICY management_records_write ON sst.management_records
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.management_records TO app_backend;

DROP TRIGGER IF EXISTS trg_management_records_touch ON sst.management_records;
CREATE TRIGGER trg_management_records_touch
  BEFORE UPDATE ON sst.management_records
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_management_records_audit ON sst.management_records;
CREATE TRIGGER trg_management_records_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.management_records
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- ---------------------------------------------------------------------------
-- 3. Enlazar estándares al nuevo módulo y activar evidencia automática
-- ---------------------------------------------------------------------------
UPDATE sst.standards_catalog sc
   SET action_path = '/app/sst/gestion?standard=' || v.code || '&type=' || v.record_type,
       action_label = 'Abrir gestión SST',
       evidence_kind = 'module',
       module_hint = v.module_hint,
       verification_mode = 'mixed',
       auto_rule = 'management_record:' || v.code
  FROM (VALUES
    ('1.1.7',  'capacitacion',        'Capacitación del COPASST y divulgación.'),
    ('1.2.1',  'capacitacion',        'Programa anual de capacitación y promoción.'),
    ('1.2.2',  'capacitacion',        'Inducción y reinducción en SST.'),
    ('1.2.3',  'capacitacion',        'Curso de 50 horas de los responsables del SG-SST.'),
    ('2.2.1',  'objetivo',            'Objetivos del SG-SST con metas medibles.'),
    ('2.3.1',  'evaluacion_inicial',  'Evaluación inicial del SG-SST.'),
    ('2.4.1',  'plan_anual',          'Plan Anual de Trabajo con actividades y responsables.'),
    ('2.5.1',  'archivo',             'Archivo y retención documental del SG-SST.'),
    ('2.6.1',  'rendicion',           'Rendición de cuentas a la alta dirección.'),
    ('2.7.1',  'matriz_legal',        'Matriz legal y verificación de requisitos.'),
    ('2.8.1',  'comunicacion',        'Mecanismos de comunicación y auto reporte.'),
    ('2.9.1',  'compra',              'Compras y adquisición de bienes y servicios.'),
    ('2.10.1', 'proveedor',           'Evaluación y selección de proveedores y contratistas.'),
    ('2.11.1', 'gestion_cambio',      'Gestión del cambio e impacto en SST.'),
    ('3.1.7',  'bienestar',           'Estilos de vida y entornos saludables.'),
    ('3.1.8',  'inspeccion',          'Agua potable, servicios sanitarios y basuras.'),
    ('3.1.9',  'inspeccion',          'Gestión de residuos sólidos, líquidos y gaseosos.'),
    ('3.2.1',  'atel',                'Reporte de accidentes y enfermedades laborales.'),
    ('3.2.2',  'atel',                'Investigación de incidentes, accidentes y enfermedades.'),
    ('3.2.3',  'atel',                'Registro y análisis estadístico de AT/EL.'),
    ('3.3.1',  'indicador',           'Indicadores de accidentalidad.'),
    ('3.3.2',  'indicador',           'Indicadores de severidad.'),
    ('3.3.3',  'indicador',           'Indicadores de mortalidad por AT.'),
    ('3.3.4',  'indicador',           'Indicadores de prevalencia de enfermedad laboral.'),
    ('3.3.5',  'indicador',           'Indicadores de incidencia de enfermedad laboral.'),
    ('3.3.6',  'indicador',           'Indicadores de ausentismo por causa médica.'),
    ('4.2.3',  'procedimiento',       'Procedimientos, instructivos, fichas y protocolos.'),
    ('4.2.4',  'inspeccion',          'Inspecciones sistemáticas a instalaciones y equipos.'),
    ('4.2.5',  'mantenimiento',       'Mantenimiento periódico de instalaciones y equipos.'),
    ('5.1.1',  'emergencia',          'Plan de prevención y respuesta ante emergencias.'),
    ('5.1.2',  'brigada',             'Brigada de prevención y respuesta ante emergencias.'),
    ('6.1.1',  'indicador',           'Definición y seguimiento de indicadores del SG-SST.'),
    ('6.1.2',  'auditoria',           'Auditoría anual del SG-SST.'),
    ('6.1.3',  'revision_direccion',  'Revisión por la alta dirección.'),
    ('7.1.1',  'mejora',              'Acciones preventivas y correctivas.'),
    ('7.1.2',  'mejora',              'Acciones de mejora por revisión de la dirección.'),
    ('7.1.3',  'mejora',              'Acciones de mejora por investigaciones de AT/EL.'),
    ('7.1.4',  'mejora',              'Plan de mejoramiento y seguimiento.')
  ) AS v(code, record_type, module_hint)
 WHERE sc.code = v.code
   AND sc.deleted_at IS NULL;

-- Estándares que se soportan con un registro, pero conservan verificación manual.
UPDATE sst.standards_catalog
   SET action_path = '/app/sst/gestion?standard=1.1.5&type=otro',
       action_label = 'Registrar soporte',
       module_hint = 'Soportes de alto riesgo y pensión especial.'
 WHERE code = '1.1.5'
   AND deleted_at IS NULL;

COMMIT;
