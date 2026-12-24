-- ============================================================================
-- VAMOSTIO - Gestión integral de residuos (3.1.9)
-- Agrega color de caneca, grupo, clase, estado físico, manejo, empresa
-- recolectora, manifiesto y empresas responsables de la recolección.
-- Migra las filas existentes y conserva las columnas propias de cada empresa.
-- ============================================================================
BEGIN;

DO $migration$
DECLARE
  v_cols319 jsonb := $cols319$[
    {"key":"waste","label":"Residuo","type":"textarea","width":240},
    {"key":"waste_group","label":"Grupo","type":"select","width":150,"options":["Normal","Especial","Peligroso"]},
    {"key":"waste_class","label":"Clase de residuo","type":"select","width":200,"options":["Ordinario","Aprovechable","Infeccioso","Cortopunzante","Anatomopatológico","Químico","Farmacéutico","Radiactivo","Electrónico (RAEE)","Especial","Otro"]},
    {"key":"waste_state","label":"Estado físico","type":"select","width":140,"options":["Sólido","Líquido","Gaseoso","Semisólido"]},
    {"key":"bin_color","label":"Color de caneca o bolsa","type":"select","width":170,"options":["Roja","Amarilla","Verde","Azul","Gris","Negra","Blanca","Naranja","Morada","Café","Otra"]},
    {"key":"source_area","label":"Área o proceso","type":"text","width":180},
    {"key":"sga_classification","label":"Clasificación SGA","type":"select","width":190,"options":["Inflamable","Corrosivo","Tóxico","Reactivo","Explosivo","Oxidante","Peligro para la salud","Infeccioso","Radiactivo","No peligroso","No aplica"]},
    {"key":"hazard","label":"Peligro o precaución","type":"textarea","width":240},
    {"key":"handling","label":"Manejo y segregación","type":"textarea","width":240},
    {"key":"collection_company","label":"Empresa recolectora","type":"select","width":200},
    {"key":"collection_frequency","label":"Frecuencia de recolección","type":"select","width":190,"options":["Diaria","Interdiaria","Semanal","Quincenal","Mensual","Semestral","Anual","Según necesidad"]},
    {"key":"manifest_number","label":"Manifiesto o acta","type":"text","width":170},
    {"key":"disposal_date","label":"Última recolección","type":"date","width":150},
    {"key":"weight_kg","label":"Cantidad (kg o L/mes)","type":"number","width":170},
    {"key":"responsible","label":"Responsable interno","type":"text","width":180},
    {"key":"status","label":"Estado","type":"select","width":140,"options":["Pendiente","Programada","Recolectada","Dispuesta","Vencida","Cerrada"]},
    {"key":"evidence","label":"Evidencia","type":"text","width":220},
    {"key":"notes","label":"Observaciones","type":"textarea","width":240}
  ]$cols319$::jsonb;
  v_record RECORD;
  v_rows jsonb;
  v_payload jsonb;
  v_cols jsonb;
  v_column jsonb;
BEGIN
  FOR v_record IN
    SELECT id, tenant_id, standard_code, status, payload
      FROM sst.standard_records
     WHERE standard_code = '3.1.9'
       AND deleted_at IS NULL
  LOOP
    v_cols := v_cols319;
    FOR v_column IN
      SELECT value
        FROM jsonb_array_elements(
          coalesce(v_record.payload->'matrix_columns', '[]'::jsonb)
        )
    LOOP
      IF v_column->>'key' NOT IN ('manager', 'waste_types', 'area')
         AND NOT EXISTS (
           SELECT 1
             FROM jsonb_array_elements(v_cols) AS standard_column
            WHERE standard_column->>'key' = v_column->>'key'
         ) THEN
        v_cols := v_cols || jsonb_build_array(v_column);
      END IF;
    END LOOP;

    SELECT coalesce(
             jsonb_agg(
               (row - 'cells') || jsonb_build_object(
                 'cells', jsonb_build_object(
                   'waste', coalesce(row->'cells'->>'waste', ''),
                   'waste_group', CASE
                     WHEN coalesce(row->'cells'->>'waste_group', '') IN ('Normal', 'Especial', 'Peligroso')
                       THEN row->'cells'->>'waste_group'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%pila%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%bater%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%electrón%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%raee%' THEN 'Especial'
                     WHEN coalesce(row->'cells'->>'sga_classification', '') IN ('Inflamable', 'Corrosivo', 'Tóxico', 'Reactivo', 'Explosivo', 'Oxidante', 'Peligro para la salud', 'Infeccioso', 'Radiactivo')
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%infecc%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%biosanit%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%cortopunz%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%quím%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%solvent%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%medicament%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%luminaria%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%fluoresc%'
                       THEN 'Peligroso'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%especial%'
                       THEN 'Especial'
                     WHEN coalesce(row->'cells'->>'waste', '') <> '' THEN 'Normal'
                     ELSE ''
                   END,
                   'waste_class', CASE
                     WHEN coalesce(row->'cells'->>'waste_class', '') IN ('Ordinario', 'Aprovechable', 'Infeccioso', 'Cortopunzante', 'Anatomopatológico', 'Químico', 'Farmacéutico', 'Radiactivo', 'Electrónico (RAEE)', 'Especial', 'Otro')
                       THEN row->'cells'->>'waste_class'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%cortopunz%' THEN 'Cortopunzante'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%anatom%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%tejido%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%cuerpo%' THEN 'Anatomopatológico'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%infecc%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%biosanit%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%guante%' THEN 'Infeccioso'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%medicament%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%farmac%' THEN 'Farmacéutico'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%pila%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%bater%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%electrón%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%raee%' THEN 'Electrónico (RAEE)'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%radiact%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%ioniz%' THEN 'Radiactivo'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%quím%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%solvent%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%reactiv%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%luminaria%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%fluoresc%' THEN 'Químico'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%aprovech%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%recicl%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%papel%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%cartón%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%plástic%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%vidrio%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%metal%' THEN 'Aprovechable'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%ordinari%' THEN 'Ordinario'
                     WHEN coalesce(row->'cells'->>'waste', '') <> '' THEN 'Otro'
                     ELSE ''
                   END,
                   'waste_state', CASE
                     WHEN coalesce(row->'cells'->>'waste_state', '') IN ('Sólido', 'Líquido', 'Gaseoso', 'Semisólido')
                       THEN row->'cells'->>'waste_state'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%líquid%' THEN 'Líquido'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%gaseos%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%emision%' THEN 'Gaseoso'
                     WHEN coalesce(row->'cells'->>'waste', '') <> '' THEN 'Sólido'
                     ELSE ''
                   END,
                   'bin_color', CASE
                     WHEN coalesce(row->'cells'->>'bin_color', '') IN ('Roja', 'Amarilla', 'Verde', 'Azul', 'Gris', 'Negra', 'Blanca', 'Naranja', 'Morada', 'Café', 'Otra')
                       THEN row->'cells'->>'bin_color'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%radiact%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%ioniz%' THEN 'Morada'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%infecc%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%biosanit%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%cortopunz%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%anatom%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%guante%' THEN 'Roja'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%pila%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%bater%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%electrón%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%raee%' THEN 'Naranja'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%aprovech%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%recicl%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%papel%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%cartón%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%plástic%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%vidrio%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%metal%' THEN 'Azul'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%aliment%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%orgánic%' THEN 'Café'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%ordinari%' THEN 'Verde'
                     WHEN coalesce(row->'cells'->>'waste', '') ILIKE '%quím%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%solvent%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%medicament%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%farmac%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%luminaria%'
                       OR coalesce(row->'cells'->>'waste', '') ILIKE '%fluoresc%' THEN 'Amarilla'
                     WHEN coalesce(row->'cells'->>'waste', '') <> '' THEN 'Gris'
                     ELSE ''
                   END,
                   'source_area', coalesce(
                     nullif(row->'cells'->>'source_area', ''),
                     nullif(row->'cells'->>'area', ''),
                     ''
                   ),
                   'sga_classification', coalesce(
                     nullif(row->'cells'->>'sga_classification', ''),
                     'No aplica'
                   ),
                   'hazard', coalesce(row->'cells'->>'hazard', ''),
                   'handling', coalesce(row->'cells'->>'handling', ''),
                   'collection_company', coalesce(
                     nullif(row->'cells'->>'collection_company', ''),
                     nullif(row->'cells'->>'manager', ''),
                     ''
                   ),
                   'collection_frequency', CASE
                     WHEN coalesce(row->'cells'->>'collection_frequency', '') IN ('Diaria', 'Interdiaria', 'Semanal', 'Quincenal', 'Mensual', 'Semestral', 'Anual', 'Según necesidad')
                       THEN row->'cells'->>'collection_frequency'
                     ELSE 'Según necesidad'
                   END,
                   'manifest_number', coalesce(row->'cells'->>'manifest_number', ''),
                   'disposal_date', coalesce(row->'cells'->>'disposal_date', ''),
                   'weight_kg', coalesce(row->'cells'->'weight_kg', 'null'::jsonb),
                   'responsible', coalesce(row->'cells'->>'responsible', ''),
                   'status', CASE
                     WHEN coalesce(row->'cells'->>'status', '') IN ('Pendiente', 'Programada', 'Recolectada', 'Dispuesta', 'Vencida', 'Cerrada')
                       THEN row->'cells'->>'status'
                     WHEN pg_input_is_valid(row->'cells'->>'disposal_date', 'date')
                       AND (row->'cells'->>'disposal_date')::date <= current_date THEN 'Dispuesta'
                     WHEN coalesce(row->'cells'->>'waste', '') <> '' THEN 'Pendiente'
                     ELSE ''
                   END,
                   'evidence', coalesce(row->'cells'->>'evidence', ''),
                   'notes', coalesce(row->'cells'->>'notes', '')
                 )
               )
             ),
             '[]'::jsonb
           )
      INTO v_rows
      FROM jsonb_array_elements(
        coalesce(v_record.payload->'matrix_rows', '[]'::jsonb)
      ) AS row;

    v_payload := v_record.payload
      || jsonb_build_object(
           'matrix_columns', v_cols,
           'matrix_rows', v_rows,
           'collection_companies',
           coalesce(v_record.payload->'collection_companies', '[]'::jsonb),
           'collection_companies_initialized',
           coalesce(
             (v_record.payload->>'collection_companies_initialized')::boolean,
             false
           )
         );

    UPDATE sst.standard_records
       SET payload = v_payload,
           updated_at = now()
     WHERE id = v_record.id;

    INSERT INTO sst.standard_record_history
      (record_id, tenant_id, standard_code, status, payload, summary)
    VALUES (
      v_record.id,
      v_record.tenant_id,
      '3.1.9',
      v_record.status,
      v_payload,
      'Migración: color de caneca, tipo de residuo, empresas recolectoras y manifiestos.'
    );
  END LOOP;
END;
$migration$;

COMMIT;
