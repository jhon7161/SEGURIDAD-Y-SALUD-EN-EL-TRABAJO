-- ============================================================================
-- VAMOSTIO - Separación de los estándares 2.9.1 y 2.10.1
-- 2.9.1 queda enfocado en la necesidad y evaluación de la compra.
-- 2.10.1 recibe la evaluación del proveedor y los documentos legales,
-- contratos y facturas que antes se gestionaban en 2.9.1.
-- ============================================================================
BEGIN;

DO $migration$
DECLARE
  v_cols291 jsonb := $cols291$[
    {"key":"request_date","label":"Fecha de solicitud","type":"date","width":140},
    {"key":"item","label":"Bien o servicio","type":"text","width":200},
    {"key":"intended_use","label":"Uso previsto / área","type":"text","width":180},
    {"key":"need","label":"Necesidad o justificación","type":"textarea","width":240},
    {"key":"sst_specifications","label":"Especificaciones de SST","type":"textarea","width":280},
    {"key":"alternatives","label":"Alternativas evaluadas","type":"textarea","width":240},
    {"key":"evaluation","label":"Evaluación técnica y de SST","type":"textarea","width":240},
    {"key":"decision","label":"Decisión de compra","type":"select","width":150,"options":["Aprobada","Aprobada con condiciones","Rechazada","Pendiente"]},
    {"key":"responsible","label":"Responsable","type":"text","width":180},
    {"key":"evidence","label":"Evidencia","type":"text","width":220}
  ]$cols291$::jsonb;
  v_cols2101 jsonb := $cols2101$[
    {"key":"provider","label":"Proveedor o contratista","type":"text","width":200},
    {"key":"service","label":"Bien o servicio","type":"text","width":200},
    {"key":"criteria","label":"Criterios SST evaluados","type":"textarea","width":280},
    {"key":"evaluation_date","label":"Fecha de evaluación","type":"date","width":140},
    {"key":"result","label":"Resultado","type":"select","width":150,"options":["Aprobado","Aprobado con condiciones","Rechazado"]},
    {"key":"status","label":"Estado","type":"select","width":140,"options":["Vigente","En seguimiento","Cerrado"]},
    {"key":"contract","label":"Contrato / orden","type":"text","width":160},
    {"key":"responsible","label":"Responsable","type":"text","width":180},
    {"key":"evidence","label":"Evidencia","type":"text","width":220}
  ]$cols2101$::jsonb;
  v_record RECORD;
  v_docs jsonb;
  v_rows291 jsonb;
  v_payload291 jsonb;
  v_payload2101 jsonb;
  v_status2101 text;
BEGIN
  FOR v_record IN
    SELECT id, tenant_id, standard_code, status, payload
      FROM sst.standard_records
     WHERE standard_code = '2.9.1'
       AND deleted_at IS NULL
  LOOP
    v_docs := coalesce(v_record.payload->'procurement_documents', '[]'::jsonb);

    SELECT coalesce(
             jsonb_agg(
               jsonb_build_object(
                 'id', row->>'id',
                 'source_ref', row->'source_ref',
                 'attachment', row->'attachment',
                 'cells', jsonb_build_object(
                   'request_date', coalesce(row->'cells'->>'request_date', ''),
                   'item', coalesce(row->'cells'->>'item', ''),
                   'intended_use', coalesce(row->'cells'->>'intended_use', ''),
                   'need', coalesce(row->'cells'->>'need', ''),
                   'sst_specifications', coalesce(
                     row->'cells'->>'sst_specifications',
                     row->'cells'->>'sst_criteria',
                     ''
                   ),
                   'alternatives', coalesce(row->'cells'->>'alternatives', ''),
                   'evaluation', coalesce(row->'cells'->>'evaluation', ''),
                   'decision', coalesce(row->'cells'->>'decision', 'Pendiente'),
                   'responsible', coalesce(row->'cells'->>'responsible', ''),
                   'evidence', concat_ws(
                     ' · ',
                     nullif(row->'cells'->>'evidence', ''),
                     CASE
                       WHEN coalesce(row->'cells'->>'supplier', '') <> ''
                       THEN 'Proveedor anterior: ' || (row->'cells'->>'supplier')
                     END,
                     CASE
                       WHEN coalesce(row->'cells'->>'contract', '') <> ''
                       THEN 'Contrato anterior: ' || (row->'cells'->>'contract')
                     END
                   )
                 )
               )
             ),
             '[]'::jsonb
           )
      INTO v_rows291
      FROM jsonb_array_elements(
        coalesce(v_record.payload->'matrix_rows', '[]'::jsonb)
      ) AS row;

    v_payload291 :=
      (v_record.payload - 'procurement_documents')
      || jsonb_build_object(
           'matrix_columns', v_cols291,
           'matrix_rows', v_rows291
         );

    UPDATE sst.standard_records
       SET payload = v_payload291,
           updated_at = now()
     WHERE id = v_record.id;

    INSERT INTO sst.standard_record_history
      (record_id, tenant_id, standard_code, status, payload, summary)
    VALUES (
      v_record.id,
      v_record.tenant_id,
      '2.9.1',
      v_record.status,
      v_payload291,
      'Migración: evaluación de proveedores, contratos y facturas movida a 2.10.1.'
    );

    INSERT INTO sst.standard_records
      (tenant_id, standard_code, status, payload, summary)
    VALUES (
      v_record.tenant_id,
      '2.10.1',
      'in_progress',
      jsonb_build_object(
        'matrix_columns', v_cols2101,
        'matrix_rows', '[]'::jsonb,
        'procurement_documents', v_docs
      ),
      'Registro creado al mover la evaluación de proveedores desde 2.9.1.'
    )
    ON CONFLICT (tenant_id, standard_code) DO UPDATE
      SET payload = sst.standard_records.payload
        || jsonb_build_object(
             'procurement_documents',
             coalesce(
               (
                 SELECT jsonb_agg(doc ORDER BY doc->>'id')
                 FROM (
                   SELECT DISTINCT ON (doc->>'id') doc
                   FROM jsonb_array_elements(
                     coalesce(
                       sst.standard_records.payload->'procurement_documents',
                       '[]'::jsonb
                     ) || v_docs
                   ) AS doc
                   ORDER BY doc->>'id'
                 ) unique_docs
               ),
               '[]'::jsonb
             )
           ),
          updated_at = now()
    RETURNING payload, status
      INTO v_payload2101, v_status2101;

    INSERT INTO sst.standard_record_history
      (record_id, tenant_id, standard_code, status, payload, summary)
    SELECT
      r.id,
      r.tenant_id,
      '2.10.1',
      r.status,
      r.payload,
      'Migración: se recibieron los documentos y la evaluación del proveedor desde 2.9.1.'
    FROM sst.standard_records r
    WHERE r.tenant_id = v_record.tenant_id
      AND r.standard_code = '2.10.1'
      AND r.deleted_at IS NULL;
  END LOOP;

  -- Normaliza todas las matrices 2.10.1, incluidas las que no venían de 2.9.1.
  UPDATE sst.standard_records r
     SET payload = r.payload
       || jsonb_build_object(
            'matrix_columns', v_cols2101,
            'matrix_rows', coalesce(
              (
                SELECT jsonb_agg(
                  jsonb_build_object(
                    'id', row->>'id',
                    'source_ref', row->'source_ref',
                    'attachment', row->'attachment',
                    'cells', jsonb_build_object(
                      'provider', coalesce(row->'cells'->>'provider', ''),
                      'service', coalesce(row->'cells'->>'service', ''),
                      'criteria', coalesce(row->'cells'->>'criteria', ''),
                      'evaluation_date', coalesce(row->'cells'->>'evaluation_date', ''),
                      'result', coalesce(row->'cells'->>'result', ''),
                      'status', coalesce(row->'cells'->>'status', ''),
                      'contract', coalesce(row->'cells'->>'contract', ''),
                      'responsible', coalesce(row->'cells'->>'responsible', ''),
                      'evidence', coalesce(row->'cells'->>'evidence', '')
                    )
                  )
                )
                FROM jsonb_array_elements(
                  coalesce(r.payload->'matrix_rows', '[]'::jsonb)
                ) AS row
              ),
              '[]'::jsonb
            )
          ),
         updated_at = now()
   WHERE r.standard_code = '2.10.1'
     AND r.deleted_at IS NULL;
END;
$migration$;

COMMIT;
