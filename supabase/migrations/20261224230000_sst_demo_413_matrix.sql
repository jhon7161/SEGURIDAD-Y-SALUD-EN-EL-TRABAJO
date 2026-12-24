-- Matriz demo del estándar 4.1.3 para demo-integral.
-- Idempotente: no sobrescribe una matriz ya guardada por la empresa.
DO $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT id
    INTO v_tenant
    FROM core.tenants
   WHERE slug = 'demo-integral'
     AND deleted_at IS NULL
   LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE NOTICE 'Tenant demo-integral no encontrado. Se omite la matriz demo de 4.1.3.';
    RETURN;
  END IF;

  INSERT INTO sst.standard_records (
    tenant_id, standard_code, status, payload, summary, created_at, updated_at
  )
  VALUES (
    v_tenant,
    '4.1.3',
    'in_progress',
    jsonb_build_object(
      'substances', 'Formaldehído; Benceno; Sílice cristalina; Medicamentos citostáticos',
      'iarc_group', 'Formaldehído (IARC 1); Benceno (IARC 1); Sílice cristalina (IARC 1); Citostáticos (IARC 1/2A)',
      'controls', 'Extracción local, ventilación, sustitución, cabina de bioseguridad y EPP respiratorio según exposición.',
      'inventory_date', '2026-02-15',
      'matrix_columns', '[
        {"key":"substance","label":"Sustancia","type":"text","width":180},
        {"key":"cas","label":"CAS","type":"text","width":120},
        {"key":"process","label":"Proceso","type":"text","width":200},
        {"key":"hazard","label":"Peligro","type":"textarea","width":240},
        {"key":"controls","label":"Controles","type":"textarea","width":260},
        {"key":"measurements","label":"Mediciones","type":"text","width":180},
        {"key":"responsible","label":"Responsable","type":"text","width":180},
        {"key":"evidence","label":"Evidencia","type":"text","width":220}
      ]'::jsonb,
      'matrix_rows', jsonb_build_array(
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'source_ref', null,
          'cells', jsonb_build_object(
            'substance', 'Formaldehído',
            'cas', '50-00-0',
            'process', 'Laboratorio de patología',
            'hazard', 'Carcinógeno y toxicidad aguda por inhalación.',
            'controls', 'Extracción local, ventilación, guantes y respirador.',
            'measurements', 'Semestral',
            'responsible', 'SST y laboratorio',
            'evidence', 'Ficha de seguridad y medición.'
          )
        ),
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'source_ref', null,
          'cells', jsonb_build_object(
            'substance', 'Benceno',
            'cas', '71-43-2',
            'process', 'Laboratorio químico',
            'hazard', 'Carcinógeno y toxicidad para la médula ósea.',
            'controls', 'Sustitución, ventilación y EPP respiratorio.',
            'measurements', 'Trimestral',
            'responsible', 'SST',
            'evidence', 'Ficha y monitoreo.'
          )
        ),
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'source_ref', null,
          'cells', jsonb_build_object(
            'substance', 'Sílice cristalina',
            'cas', '14808-60-7',
            'process', 'Mantenimiento y obra',
            'hazard', 'Carcinógeno respiratorio y silicosis.',
            'controls', 'Humectación, extracción y respirador.',
            'measurements', 'Semestral',
            'responsible', 'SST y contratistas',
            'evidence', 'Medición y ficha.'
          )
        ),
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'source_ref', null,
          'cells', jsonb_build_object(
            'substance', 'Medicamentos citostáticos',
            'cas', 'Varios',
            'process', 'Preparación de quimioterapia',
            'hazard', 'Toxicidad aguda y carcinogenicidad.',
            'controls', 'Cabina de bioseguridad, EPP y protocolo de derrames.',
            'measurements', 'Anual',
            'responsible', 'SST y farmacia',
            'evidence', 'Protocolo y capacitación.'
          )
        )
      ),
      'matrix_summary', '4 fila(s) en la matriz de Identificación de sustancias carcinógenas o de toxicidad aguda.'
    ),
    'Matriz demo de sustancias carcinógenas o de toxicidad aguda con 4 sustancias priorizadas.',
    now(),
    now()
  )
  ON CONFLICT (tenant_id, standard_code) DO NOTHING;
END $$;
