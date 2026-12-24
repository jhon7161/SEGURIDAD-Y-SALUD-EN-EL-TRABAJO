-- ============================================================================
-- VAMOSTIO · Cuestionario sociodemográfico alineado con la norma y grupos de
-- protección laboral (embarazo, lactancia, pre-pensión, vulnerabilidad y
-- estabilidad laboral reforzada).
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.seed_sociodemographic_fields(p_tenant_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO hr.sociodemographic_fields
    (tenant_id, code, label, field_type, options, help_text, is_required, sort_order)
  SELECT p_tenant_id, v.code, v.label, v.field_type, v.options, v.help_text,
         v.is_required, v.sort_order
    FROM (VALUES
      ('marital_status', 'Estado civil', 'select',
       '["soltero","casado","union_libre","separado","viudo"]'::jsonb,
       'Selecciona tu estado civil actual.', true, 10),
      ('education_level', 'Nivel educativo', 'select',
       '["ninguno","primaria","secundaria","tecnico","tecnologo","universitario","posgrado"]'::jsonb,
       'Último nivel educativo certificado.', true, 20),
      ('stratum', 'Estrato socioeconómico', 'number',
       '[]'::jsonb, 'Estrato del lugar de residencia (1 a 6).', true, 30),
      ('ethnicity', 'Pertenencia étnica', 'select',
       '["mestizo","indigena","afrocolombiano","raizal","palenquero","rom","ninguno"]'::jsonb,
       'Si aplica, selecciona la comunidad a la que perteneces.', false, 40),
      ('disability', '¿Tienes alguna discapacidad?', 'boolean',
       '[]'::jsonb, 'Esta información permite ajustes razonables y protección reforzada.', true, 50),
      ('disability_type', 'Tipo de discapacidad', 'select',
       '["fisica","visual","auditiva","intelectual","psicosocial","multiple","otra"]'::jsonb,
       'Solo si reportaste una discapacidad.', false, 60),
      ('dependents_count', 'Personas a cargo', 'number',
       '[]'::jsonb, 'Número de personas que dependen económicamente de ti.', false, 70),
      ('housing_type', 'Tipo de vivienda', 'select',
       '["propia","arriendo","familiar","otra"]'::jsonb,
       'Tipo de vivienda donde resides.', false, 80),
      ('blood_type', 'Tipo de sangre', 'select',
       '["O+","O-","A+","A-","B+","B-","AB+","AB-"]'::jsonb,
       'Dato útil para emergencias.', false, 90),
      ('allergies', 'Alergias o condiciones de salud relevantes', 'textarea',
       '[]'::jsonb, 'Medicamentos, alimentos u otras alergias.', false, 100),
      ('pregnancy', '¿Te encuentras en estado de embarazo?', 'boolean',
       '[]'::jsonb,
       'Activa el fuero de maternidad y el grupo de embarazo. Puedes actualizar tu respuesta cuando cambie tu situación.',
       false, 120),
      ('pregnancy_due_date', 'Fecha probable de parto', 'date',
       '[]'::jsonb, 'Aplica si reportas embarazo o lactancia.', false, 130),
      ('breastfeeding', '¿Te encuentras en periodo de lactancia materna?', 'boolean',
       '[]'::jsonb,
       'Activa el grupo de lactancia y las medidas de protección laboral.', false, 140),
      ('prepensionado', '¿Te faltan tres años o menos para cumplir la edad de pensión?', 'boolean',
       '[]'::jsonb,
       'Activa el grupo de pre-pensión o fuero de pensión (Ley 797 de 2003, art. 12).',
       false, 150),
      ('pension_expected_date', 'Fecha esperada de pensión', 'date',
       '[]'::jsonb, 'Aplica si estás en pre-pensión.', false, 160),
      ('vulnerability_group', 'Grupo de vulnerabilidad o protección especial', 'select',
       '["Ninguno","Discapacidad","Enfermedad laboral","Enfermedad catastrófica o ruinosa","Cáncer","VIH / SIDA","Enfermedad renal crónica","Fuero sindical","Víctima del conflicto armado","Violencia de género","Otro"]'::jsonb,
       'Selecciona el grupo que aplique para activar la estabilidad laboral reforzada.',
       false, 170),
      ('stability_protection', '¿Requieres estabilidad laboral reforzada por otra situación?', 'boolean',
       '[]'::jsonb,
       'Marca sí si tienes otra protección legal vigente (por ejemplo fuero sindical, víctima del conflicto o violencia de género).',
       false, 180),
      ('health_conditions', 'Condiciones de salud diagnosticadas o en seguimiento', 'textarea',
       '[]'::jsonb,
       'Opcional. No reemplaza la historia clínica; se usa para ajustes razonables y vigilancia epidemiológica.',
       false, 190)
    ) AS v(code, label, field_type, options, help_text, is_required, sort_order)
   WHERE NOT EXISTS (
     SELECT 1 FROM hr.sociodemographic_fields f
      WHERE f.tenant_id = p_tenant_id
        AND f.code = v.code
        AND f.deleted_at IS NULL
   );
$$;

GRANT EXECUTE ON FUNCTION app.seed_sociodemographic_fields(uuid) TO app_backend;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM core.tenants LOOP
    PERFORM app.seed_sociodemographic_fields(r.id);
  END LOOP;
END $$;

COMMIT;
