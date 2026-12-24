-- ============================================================================
-- VAMOSTIO - Listas desplegables y actividades básicas de salud
-- 2.11.1 recibe las columnas de tipo, origen, impacto, aprobación y estado.
-- 3.1.2 recibe las columnas de tipo, población, frecuencia, base legal y estado.
-- Las filas existentes se conservan y se completan con valores inferidos.
-- ============================================================================
BEGIN;

DO $migration$
DECLARE
  v_cols2111 jsonb := $cols2111$[
    {"key":"change_date","label":"Fecha","type":"date","width":140},
    {"key":"change","label":"Descripción del cambio","type":"textarea","width":260},
    {"key":"change_type","label":"Tipo de cambio","type":"select","width":170,"options":["Proceso","Infraestructura","Equipo","Tecnología","Organización","Contratista","Proveedor","Producto","Otro"]},
    {"key":"origin","label":"Origen","type":"select","width":150,"options":["Interno","Externo","Cliente","Normativo","Proveedor","Otro"]},
    {"key":"impact_level","label":"Nivel de impacto","type":"select","width":140,"options":["Alto","Medio","Bajo"]},
    {"key":"impact","label":"Impacto en SST","type":"textarea","width":280},
    {"key":"actions","label":"Acciones y controles","type":"textarea","width":280},
    {"key":"responsible","label":"Responsable","type":"text","width":180},
    {"key":"approval","label":"Aprobado por","type":"text","width":180},
    {"key":"approval_status","label":"Estado de aprobación","type":"select","width":170,"options":["Pendiente","Aprobado","Aprobado con condiciones","Rechazado"]},
    {"key":"status","label":"Estado del cambio","type":"select","width":150,"options":["Abierto","En ejecución","Cerrado","Cancelado"]},
    {"key":"evidence","label":"Evidencia","type":"text","width":220}
  ]$cols2111$::jsonb;
  v_cols312 jsonb := $cols312$[
    {"key":"activity_type","label":"Tipo de actividad","type":"select","width":190,"options":["Medicina del trabajo","Promoción de la salud","Prevención de enfermedades","Vigilancia epidemiológica","Salud mental","Vacunación","Reincorporación laboral","Otro"]},
    {"key":"activity","label":"Actividad","type":"textarea","width":260},
    {"key":"target_population","label":"Población objetivo","type":"text","width":190},
    {"key":"frequency","label":"Frecuencia","type":"select","width":140,"options":["Anual","Semestral","Trimestral","Mensual","Permanente","Única"]},
    {"key":"activity_date","label":"Fecha","type":"date","width":140},
    {"key":"participants","label":"Participantes","type":"number","width":110},
    {"key":"responsible","label":"Responsable","type":"text","width":180},
    {"key":"topics","label":"Temas","type":"textarea","width":240},
    {"key":"legal_basis","label":"Base legal","type":"text","width":220},
    {"key":"status","label":"Estado","type":"select","width":140,"options":["Programada","Ejecutada","Reprogramada","Cancelada"]},
    {"key":"evidence","label":"Evidencia","type":"text","width":220}
  ]$cols312$::jsonb;
  v_record RECORD;
  v_rows jsonb;
  v_payload jsonb;
  v_cols jsonb;
  v_column jsonb;
BEGIN
  -- 2.11.1 Gestión del cambio ------------------------------------------------
  FOR v_record IN
    SELECT id, tenant_id, standard_code, status, payload
      FROM sst.standard_records
     WHERE standard_code = '2.11.1'
       AND deleted_at IS NULL
  LOOP
    v_cols := v_cols2111;
    FOR v_column IN
      SELECT value
        FROM jsonb_array_elements(
          coalesce(v_record.payload->'matrix_columns', '[]'::jsonb)
        )
    LOOP
      IF NOT EXISTS (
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
                   'change_date', coalesce(row->'cells'->>'change_date', ''),
                   'change', coalesce(row->'cells'->>'change', ''),
                   'change_type', CASE
                     WHEN coalesce(row->'cells'->>'change_type', '') IN (
                       'Proceso', 'Infraestructura', 'Equipo', 'Tecnología',
                       'Organización', 'Contratista', 'Proveedor', 'Producto', 'Otro'
                     ) THEN row->'cells'->>'change_type'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%equipo%' THEN 'Equipo'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%sede%'
                       OR coalesce(row->'cells'->>'change', '') ILIKE '%infraestructura%' THEN 'Infraestructura'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%proveedor%' THEN 'Proveedor'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%contratista%' THEN 'Contratista'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%proceso%' THEN 'Proceso'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%cargo%'
                       OR coalesce(row->'cells'->>'change', '') ILIKE '%organizaci%' THEN 'Organización'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%tecnolog%'
                       OR coalesce(row->'cells'->>'change', '') ILIKE '%software%' THEN 'Tecnología'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%producto%' THEN 'Producto'
                     WHEN coalesce(row->'cells'->>'change', '') <> '' THEN 'Otro'
                     ELSE ''
                   END,
                   'origin', CASE
                     WHEN coalesce(row->'cells'->>'origin', '') IN (
                       'Interno', 'Externo', 'Cliente', 'Normativo', 'Proveedor', 'Otro'
                     ) THEN row->'cells'->>'origin'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%proveedor%' THEN 'Proveedor'
                     WHEN coalesce(row->'cells'->>'change', '') ILIKE '%norma%'
                       OR coalesce(row->'cells'->>'change', '') ILIKE '%legal%' THEN 'Normativo'
                     WHEN coalesce(row->'cells'->>'change', '') <> '' THEN 'Interno'
                     ELSE ''
                   END,
                   'impact_level', CASE
                     WHEN coalesce(row->'cells'->>'impact_level', '') IN ('Alto', 'Medio', 'Bajo')
                       THEN row->'cells'->>'impact_level'
                     WHEN coalesce(row->'cells'->>'impact', '') ILIKE '%alto%'
                       OR coalesce(row->'cells'->>'impact', '') ILIKE '%crític%'
                       OR coalesce(row->'cells'->>'impact', '') ILIKE '%intolerable%' THEN 'Alto'
                     WHEN coalesce(row->'cells'->>'impact', '') <> '' THEN 'Medio'
                     ELSE ''
                   END,
                   'impact', coalesce(row->'cells'->>'impact', ''),
                   'actions', coalesce(row->'cells'->>'actions', ''),
                   'responsible', coalesce(row->'cells'->>'responsible', ''),
                   'approval', coalesce(row->'cells'->>'approval', ''),
                   'approval_status', CASE
                     WHEN coalesce(row->'cells'->>'approval_status', '') IN (
                       'Pendiente', 'Aprobado', 'Aprobado con condiciones', 'Rechazado'
                     ) THEN row->'cells'->>'approval_status'
                     WHEN coalesce(row->'cells'->>'approval', '') <> '' THEN 'Aprobado'
                     ELSE 'Pendiente'
                   END,
                   'status', CASE
                     WHEN coalesce(row->'cells'->>'status', '') IN (
                       'Abierto', 'En ejecución', 'Cerrado', 'Cancelado'
                     ) THEN row->'cells'->>'status'
                     ELSE 'Abierto'
                   END,
                   'evidence', coalesce(row->'cells'->>'evidence', '')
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
      || jsonb_build_object('matrix_columns', v_cols, 'matrix_rows', v_rows);

    UPDATE sst.standard_records
       SET payload = v_payload,
           updated_at = now()
     WHERE id = v_record.id;

    INSERT INTO sst.standard_record_history
      (record_id, tenant_id, standard_code, status, payload, summary)
    VALUES (
      v_record.id,
      v_record.tenant_id,
      '2.11.1',
      v_record.status,
      v_payload,
      'Migración: listas desplegables de tipo, origen, impacto, aprobación y estado.'
    );
  END LOOP;

  -- 3.1.2 Actividades de medicina del trabajo y promoción de la salud -------
  FOR v_record IN
    SELECT id, tenant_id, standard_code, status, payload
      FROM sst.standard_records
     WHERE standard_code = '3.1.2'
       AND deleted_at IS NULL
  LOOP
    v_cols := v_cols312;
    FOR v_column IN
      SELECT value
        FROM jsonb_array_elements(
          coalesce(v_record.payload->'matrix_columns', '[]'::jsonb)
        )
    LOOP
      IF NOT EXISTS (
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
                   'activity_type', CASE
                     WHEN coalesce(row->'cells'->>'activity_type', '') IN (
                       'Medicina del trabajo', 'Promoción de la salud',
                       'Prevención de enfermedades', 'Vigilancia epidemiológica',
                       'Salud mental', 'Vacunación', 'Reincorporación laboral', 'Otro'
                     ) THEN row->'cells'->>'activity_type'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%vacun%' THEN 'Vacunación'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%salud mental%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%estrés%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%psicosocial%' THEN 'Salud mental'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%vigilancia%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%epidemiol%' THEN 'Vigilancia epidemiológica'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%reincorpor%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%reintegro%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%rehabilit%' THEN 'Reincorporación laboral'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%examen%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%médic%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%emo%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%recomendaci%' THEN 'Medicina del trabajo'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%tamiz%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%detección%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%cáncer%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%hipertens%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%glucosa%' THEN 'Prevención de enfermedades'
                     WHEN coalesce(row->'cells'->>'activity', '') ILIKE '%promoción%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%pausa%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%estilo%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%aliment%'
                       OR coalesce(row->'cells'->>'activity', '') ILIKE '%actividad física%' THEN 'Promoción de la salud'
                     WHEN coalesce(row->'cells'->>'activity', '') <> '' THEN 'Otro'
                     ELSE ''
                   END,
                   'activity', coalesce(row->'cells'->>'activity', ''),
                   'target_population', coalesce(
                     nullif(row->'cells'->>'target_population', ''),
                     CASE WHEN coalesce(row->'cells'->>'activity', '') <> ''
                       THEN 'Todos los trabajadores' ELSE '' END
                   ),
                   'frequency', CASE
                     WHEN coalesce(row->'cells'->>'frequency', '') IN (
                       'Anual', 'Semestral', 'Trimestral', 'Mensual', 'Permanente', 'Única'
                     ) THEN row->'cells'->>'frequency'
                     WHEN coalesce(row->'cells'->>'activity', '') <> '' THEN 'Anual'
                     ELSE ''
                   END,
                   'activity_date', coalesce(row->'cells'->>'activity_date', ''),
                   'participants', coalesce(row->'cells'->'participants', '0'::jsonb),
                   'responsible', coalesce(row->'cells'->>'responsible', ''),
                   'topics', coalesce(row->'cells'->>'topics', ''),
                   'legal_basis', coalesce(
                     nullif(row->'cells'->>'legal_basis', ''),
                     CASE WHEN coalesce(row->'cells'->>'activity', '') <> ''
                       THEN 'Resolución 0312 de 2019' ELSE '' END
                   ),
                   'status', CASE
                     WHEN coalesce(row->'cells'->>'status', '') IN (
                       'Programada', 'Ejecutada', 'Reprogramada', 'Cancelada'
                     ) THEN row->'cells'->>'status'
                     WHEN pg_input_is_valid(row->'cells'->>'activity_date', 'date')
                       AND (row->'cells'->>'activity_date')::date <= current_date THEN 'Ejecutada'
                     WHEN coalesce(row->'cells'->>'activity', '') <> '' THEN 'Programada'
                     ELSE ''
                   END,
                   'evidence', coalesce(row->'cells'->>'evidence', '')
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
      || jsonb_build_object('matrix_columns', v_cols, 'matrix_rows', v_rows);

    UPDATE sst.standard_records
       SET payload = v_payload,
           updated_at = now()
     WHERE id = v_record.id;

    INSERT INTO sst.standard_record_history
      (record_id, tenant_id, standard_code, status, payload, summary)
    VALUES (
      v_record.id,
      v_record.tenant_id,
      '3.1.2',
      v_record.status,
      v_payload,
      'Migración: tipo, población, frecuencia, base legal y estado de las actividades de salud.'
    );
  END LOOP;
END;
$migration$;

COMMIT;
