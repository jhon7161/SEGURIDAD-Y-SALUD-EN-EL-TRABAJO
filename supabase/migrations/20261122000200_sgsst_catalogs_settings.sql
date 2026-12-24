-- ============================================================================
-- VAMOSTIO - Catálogos maestros y activación de componentes por empresa
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.sg_catalog_definitions (
  code        text PRIMARY KEY,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order  integer NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.sg_catalog_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid REFERENCES core.tenants(id) ON DELETE CASCADE,
  catalog_code text NOT NULL REFERENCES sst.sg_catalog_definitions(code) ON DELETE CASCADE,
  item_code    text NOT NULL,
  label        text NOT NULL,
  parent_code  text,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order   integer NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sg_catalog_item
  ON sst.sg_catalog_items (
    COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid),
    catalog_code,
    item_code
  )
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sg_catalog_items_catalog
  ON sst.sg_catalog_items (catalog_code, tenant_id, sort_order)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.sg_component_settings (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  component_code text NOT NULL REFERENCES sst.sg_components(code) ON DELETE CASCADE,
  is_active      boolean NOT NULL DEFAULT true,
  settings       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, component_code)
);

CREATE INDEX IF NOT EXISTS idx_sg_component_settings_tenant
  ON sst.sg_component_settings (tenant_id, is_active);

ALTER TABLE sst.sg_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.sg_component_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sg_catalog_items_select ON sst.sg_catalog_items;
CREATE POLICY sg_catalog_items_select ON sst.sg_catalog_items
  FOR SELECT
  USING (
    (tenant_id IS NULL OR tenant_id = app.current_tenant_id())
    AND (app.has_permission('sgsst.read') OR app.has_permission('sst.read'))
  );

DROP POLICY IF EXISTS sg_catalog_items_insert ON sst.sg_catalog_items;
CREATE POLICY sg_catalog_items_insert ON sst.sg_catalog_items
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  );

DROP POLICY IF EXISTS sg_catalog_items_update ON sst.sg_catalog_items;
CREATE POLICY sg_catalog_items_update ON sst.sg_catalog_items
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  );

DROP POLICY IF EXISTS sg_catalog_items_delete ON sst.sg_catalog_items;
CREATE POLICY sg_catalog_items_delete ON sst.sg_catalog_items
  FOR DELETE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  );

DROP POLICY IF EXISTS sg_component_settings_select ON sst.sg_component_settings;
CREATE POLICY sg_component_settings_select ON sst.sg_component_settings
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sgsst.read') OR app.has_permission('sst.read'))
  );

DROP POLICY IF EXISTS sg_component_settings_write ON sst.sg_component_settings;
CREATE POLICY sg_component_settings_write ON sst.sg_component_settings
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_permission('sgsst.manage') OR app.has_permission('sst.manage'))
  );

DROP TRIGGER IF EXISTS trg_sg_catalog_items_touch ON sst.sg_catalog_items;
CREATE TRIGGER trg_sg_catalog_items_touch
  BEFORE UPDATE ON sst.sg_catalog_items
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sg_component_settings_touch ON sst.sg_component_settings;
CREATE TRIGGER trg_sg_component_settings_touch
  BEFORE UPDATE ON sst.sg_component_settings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

GRANT SELECT ON sst.sg_catalog_definitions TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.sg_catalog_items TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.sg_component_settings TO app_backend;

INSERT INTO sst.sg_catalog_definitions (code, title, description, sort_order)
VALUES
  ('CAT-001', 'Actividades económicas CIIU', 'Clasificación CIIU y actividad económica principal.', 1),
  ('CAT-002', 'Clases de riesgo laboral', 'Clases de riesgo I a V y su aplicabilidad.', 2),
  ('CAT-003', 'Categorías de peligros', 'Categorías generales de peligros.', 3),
  ('CAT-004', 'Peligros específicos', 'Catálogo de peligros específicos.', 4),
  ('CAT-005', 'Efectos posibles en la salud', 'Efectos y consecuencias en la salud.', 5),
  ('CAT-006', 'Medidas de intervención', 'Medidas de prevención y control.', 6),
  ('CAT-007', 'Jerarquía de controles', 'Eliminación, sustitución, ingeniería, administrativo y EPP.', 7),
  ('CAT-008', 'Tipos de EPP', 'Tipos de protección personal.', 8),
  ('CAT-009', 'Tipos de inspecciones', 'Tipos de inspección por instalación, equipo o proceso.', 9),
  ('CAT-010', 'Tipos de eventos laborales', 'Accidente de trabajo, enfermedad laboral e incidente.', 10),
  ('CAT-011', 'Tipos de lesiones', 'Clasificación de lesiones.', 11),
  ('CAT-012', 'Agentes y mecanismos de accidente', 'Agentes y mecanismos involucrados.', 12),
  ('CAT-013', 'Causas de accidentes e incidentes', 'Causas inmediatas, básicas y raíz.', 13),
  ('CAT-014', 'Tipos de exámenes ocupacionales', 'Ingreso, periódico, egreso, post-incapacidad y reubicación.', 14),
  ('CAT-015', 'Tipos de conceptos de aptitud', 'Apto, con restricciones, no apto y aplazado.', 15),
  ('CAT-016', 'Tipos de restricciones laborales', 'Restricciones y recomendaciones.', 16),
  ('CAT-017', 'Programas de vigilancia epidemiológica', 'PVE por riesgo o condición de salud.', 17),
  ('CAT-018', 'Tipos de capacitaciones', 'Inducción, reinducción y formación específica.', 18),
  ('CAT-019', 'Tipos de comités', 'COPASST y Comité de Convivencia Laboral.', 19),
  ('CAT-020', 'Tipos de emergencias', 'Amenazas y escenarios de emergencia.', 20),
  ('CAT-021', 'Equipos de emergencia', 'Extintores, botiquines, camillas, alarmas y señalización.', 21),
  ('CAT-022', 'Tipos de auditoría', 'Interna, externa, Ministerio y ARL.', 22),
  ('CAT-023', 'Tipos de hallazgos', 'No conformidad, observación y oportunidad de mejora.', 23),
  ('CAT-024', 'Tipos de acciones', 'Correctiva, preventiva y de mejora.', 24),
  ('CAT-025', 'Estados de procesos', 'Estados generales de registros y acciones.', 25),
  ('CAT-026', 'Periodicidades', 'Frecuencias de ejecución y seguimiento.', 26),
  ('CAT-027', 'Unidades de medida', 'Unidades para cantidades e indicadores.', 27),
  ('CAT-028', 'Indicadores SST', 'Indicadores de estructura, proceso y resultado.', 28),
  ('CAT-029', 'Normativa legal', 'Normas y requisitos legales aplicables.', 29),
  ('CAT-030', 'Estándares mínimos', 'Estándares de la Resolución 0312 de 2019.', 30),
  ('CAT-031', 'Documentos y evidencias', 'Tipos de documentos y evidencias.', 31),
  ('CAT-032', 'Tipos de mantenimiento', 'Preventivo, correctivo y predictivo.', 32),
  ('CAT-033', 'Sustancias químicas y clasificación de peligros', 'SGA y peligros de sustancias químicas.', 33),
  ('CAT-034', 'Equipos y elementos de medición', 'Equipos, calibración y elementos de medición.', 34),
  ('CAT-035', 'Permisos de trabajo', 'Permisos especiales y análisis de trabajo seguro.', 35),
  ('CAT-036', 'Tipos de contratistas y servicios', 'Proveedores, contratistas y servicios especializados.', 36)
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

INSERT INTO sst.sg_catalog_items (tenant_id, catalog_code, item_code, label, sort_order)
SELECT NULL, v.catalog_code, v.item_code, v.label, v.sort_order
FROM (VALUES
  ('CAT-002', 'I', 'Riesgo I', 1),
  ('CAT-002', 'II', 'Riesgo II', 2),
  ('CAT-002', 'III', 'Riesgo III', 3),
  ('CAT-002', 'IV', 'Riesgo IV', 4),
  ('CAT-002', 'V', 'Riesgo V', 5),
  ('CAT-003', 'BIOLOGICO', 'Biológico', 1),
  ('CAT-003', 'FISICO', 'Físico', 2),
  ('CAT-003', 'QUIMICO', 'Químico', 3),
  ('CAT-003', 'PSICOSOCIAL', 'Psicosocial', 4),
  ('CAT-003', 'BIOMECANICO', 'Biomecánico', 5),
  ('CAT-003', 'SEGURIDAD', 'Condiciones de seguridad', 6),
  ('CAT-003', 'NATURAL', 'Fenómenos naturales', 7),
  ('CAT-007', 'ELIMINACION', 'Eliminación', 1),
  ('CAT-007', 'SUSTITUCION', 'Sustitución', 2),
  ('CAT-007', 'INGENIERIA', 'Ingeniería', 3),
  ('CAT-007', 'ADMINISTRATIVO', 'Administrativo', 4),
  ('CAT-007', 'EPP', 'EPP', 5),
  ('CAT-008', 'CABEZA', 'Cabeza', 1),
  ('CAT-008', 'VISUAL', 'Visual', 2),
  ('CAT-008', 'AUDITIVO', 'Auditivo', 3),
  ('CAT-008', 'RESPIRATORIO', 'Respiratorio', 4),
  ('CAT-008', 'MANOS', 'Manos', 5),
  ('CAT-008', 'PIES', 'Pies', 6),
  ('CAT-008', 'CUERPO', 'Cuerpo', 7),
  ('CAT-008', 'ALTURAS', 'Trabajo en alturas', 8),
  ('CAT-008', 'ELECTRICO', 'Eléctrico', 9),
  ('CAT-008', 'RADIACION', 'Radiación', 10),
  ('CAT-009', 'LOCATIVA', 'Locativa', 1),
  ('CAT-009', 'ELECTRICA', 'Eléctrica', 2),
  ('CAT-009', 'MAQUINARIA', 'Maquinaria', 3),
  ('CAT-009', 'HERRAMIENTAS', 'Herramientas', 4),
  ('CAT-009', 'EQUIPOS', 'Equipos', 5),
  ('CAT-009', 'ALMACENAMIENTO', 'Almacenamiento', 6),
  ('CAT-009', 'ORDEN_ASEO', 'Orden y aseo', 7),
  ('CAT-009', 'EXTINTORES', 'Extintores', 8),
  ('CAT-009', 'EMERGENCIA', 'Elementos de emergencia', 9),
  ('CAT-010', 'AT', 'Accidente de trabajo', 1),
  ('CAT-010', 'EL', 'Enfermedad laboral', 2),
  ('CAT-010', 'INCIDENTE', 'Incidente', 3),
  ('CAT-014', 'INGRESO', 'Ingreso', 1),
  ('CAT-014', 'PERIODICO', 'Periódico', 2),
  ('CAT-014', 'EGRESO', 'Egreso', 3),
  ('CAT-014', 'POST_INCAPACIDAD', 'Post-incapacidad', 4),
  ('CAT-014', 'REUBICACION', 'Reubicación', 5),
  ('CAT-015', 'APTO', 'Apto', 1),
  ('CAT-015', 'APTO_RESTRICCIONES', 'Apto con restricciones', 2),
  ('CAT-015', 'NO_APTO', 'No apto', 3),
  ('CAT-015', 'APLAZADO', 'Aplazado', 4),
  ('CAT-017', 'OSTEOMUSCULAR', 'Osteomuscular', 1),
  ('CAT-017', 'AUDITIVO', 'Auditivo', 2),
  ('CAT-017', 'VISUAL', 'Visual', 3),
  ('CAT-017', 'RESPIRATORIO', 'Respiratorio', 4),
  ('CAT-017', 'CARDIOVASCULAR', 'Cardiovascular', 5),
  ('CAT-017', 'PSICOSOCIAL', 'Psicosocial', 6),
  ('CAT-017', 'BIOLOGICO', 'Biológico', 7),
  ('CAT-017', 'QUIMICO', 'Químico', 8),
  ('CAT-017', 'RADIACIONES', 'Radiaciones', 9),
  ('CAT-018', 'INDUCCION', 'Inducción', 1),
  ('CAT-018', 'REINDUCCION', 'Reinducción', 2),
  ('CAT-018', 'ESPECIFICA', 'Formación específica', 3),
  ('CAT-018', 'EMERGENCIAS', 'Emergencias', 4),
  ('CAT-018', 'EPP', 'Uso de EPP', 5),
  ('CAT-018', 'COPASST', 'Formación COPASST', 6),
  ('CAT-019', 'COPASST', 'COPASST', 1),
  ('CAT-019', 'CONVIVENCIA', 'Comité de Convivencia Laboral', 2),
  ('CAT-020', 'SISMO', 'Sismo', 1),
  ('CAT-020', 'INCENDIO', 'Incendio', 2),
  ('CAT-020', 'INUNDACION', 'Inundación', 3),
  ('CAT-020', 'DERRAME', 'Derrame de sustancias', 4),
  ('CAT-020', 'MEDICA', 'Emergencia médica', 5),
  ('CAT-020', 'EVACUACION', 'Evacuación', 6),
  ('CAT-021', 'EXTINTOR', 'Extintor', 1),
  ('CAT-021', 'BOTIQUIN', 'Botiquín', 2),
  ('CAT-021', 'CAMILLA', 'Camilla', 3),
  ('CAT-021', 'ALARMA', 'Alarma', 4),
  ('CAT-021', 'SEÑALIZACION', 'Señalización', 5),
  ('CAT-022', 'INTERNA', 'Auditoría interna', 1),
  ('CAT-022', 'EXTERNA', 'Auditoría externa', 2),
  ('CAT-022', 'MINISTERIO', 'Auditoría del Ministerio', 3),
  ('CAT-022', 'ARL', 'Auditoría ARL', 4),
  ('CAT-023', 'NO_CONFORMIDAD', 'No conformidad', 1),
  ('CAT-023', 'OBSERVACION', 'Observación', 2),
  ('CAT-023', 'OPORTUNIDAD', 'Oportunidad de mejora', 3),
  ('CAT-024', 'CORRECTIVA', 'Correctiva', 1),
  ('CAT-024', 'PREVENTIVA', 'Preventiva', 2),
  ('CAT-024', 'MEJORA', 'Mejora', 3),
  ('CAT-025', 'PENDIENTE', 'Pendiente', 1),
  ('CAT-025', 'EN_PROCESO', 'En proceso', 2),
  ('CAT-025', 'COMPLETADO', 'Completado', 3),
  ('CAT-025', 'VENCIDO', 'Vencido', 4),
  ('CAT-025', 'NO_APLICA', 'No aplica', 5),
  ('CAT-026', 'DIARIA', 'Diaria', 1),
  ('CAT-026', 'SEMANAL', 'Semanal', 2),
  ('CAT-026', 'MENSUAL', 'Mensual', 3),
  ('CAT-026', 'TRIMESTRAL', 'Trimestral', 4),
  ('CAT-026', 'SEMESTRAL', 'Semestral', 5),
  ('CAT-026', 'ANUAL', 'Anual', 6),
  ('CAT-026', 'SEGUN_NECESIDAD', 'Según necesidad', 7),
  ('CAT-027', 'PORCENTAJE', 'Porcentaje (%)', 1),
  ('CAT-027', 'DIAS', 'Días', 2),
  ('CAT-027', 'HORAS', 'Horas', 3),
  ('CAT-027', 'PERSONAS', 'Personas', 4),
  ('CAT-027', 'EVENTOS', 'Eventos', 5),
  ('CAT-027', 'UNIDADES', 'Unidades', 6),
  ('CAT-028', 'FRECUENCIA', 'Frecuencia de accidentalidad', 1),
  ('CAT-028', 'SEVERIDAD', 'Severidad de accidentalidad', 2),
  ('CAT-028', 'MORTALIDAD', 'Mortalidad por AT', 3),
  ('CAT-028', 'PREVALENCIA_EL', 'Prevalencia de enfermedad laboral', 4),
  ('CAT-028', 'INCIDENCIA_EL', 'Incidencia de enfermedad laboral', 5),
  ('CAT-028', 'AUSENTISMO', 'Ausentismo por causa médica', 6),
  ('CAT-031', 'POLITICA', 'Política', 1),
  ('CAT-031', 'MANUAL', 'Manual', 2),
  ('CAT-031', 'PROCEDIMIENTO', 'Procedimiento', 3),
  ('CAT-031', 'INSTRUCTIVO', 'Instructivo', 4),
  ('CAT-031', 'FORMATO', 'Formato', 5),
  ('CAT-031', 'REGISTRO', 'Registro', 6),
  ('CAT-031', 'MATRIZ', 'Matriz', 7),
  ('CAT-031', 'PROTOCOLO', 'Protocolo', 8),
  ('CAT-031', 'PROGRAMA', 'Programa', 9),
  ('CAT-031', 'PLAN', 'Plan', 10),
  ('CAT-031', 'ACTA', 'Acta', 11),
  ('CAT-031', 'INFORME', 'Informe', 12),
  ('CAT-032', 'PREVENTIVO', 'Preventivo', 1),
  ('CAT-032', 'CORRECTIVO', 'Correctivo', 2),
  ('CAT-032', 'PREDICTIVO', 'Predictivo', 3),
  ('CAT-035', 'ALTURAS', 'Trabajo en alturas', 1),
  ('CAT-035', 'ESPACIOS_CONFINADOS', 'Espacios confinados', 2),
  ('CAT-035', 'CALIENTE', 'Trabajo en caliente', 3),
  ('CAT-035', 'ELECTRICO', 'Trabajo eléctrico', 4),
  ('CAT-035', 'EXCAVACION', 'Excavación', 5),
  ('CAT-035', 'IZAJE', 'Izaje', 6),
  ('CAT-036', 'PROVEEDOR', 'Proveedor', 1),
  ('CAT-036', 'CONTRATISTA', 'Contratista', 2),
  ('CAT-036', 'SUBCONTRATISTA', 'Subcontratista', 3),
  ('CAT-036', 'TEMPORAL', 'Personal temporal', 4),
  ('CAT-036', 'SERVICIOS', 'Servicios especializados', 5)
) AS v(catalog_code, item_code, label, sort_order)
ON CONFLICT DO NOTHING;

COMMIT;
