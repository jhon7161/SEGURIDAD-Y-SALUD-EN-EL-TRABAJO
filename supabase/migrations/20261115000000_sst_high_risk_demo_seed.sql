-- ============================================================================
-- VAMOSTIO · Datos demo de trabajadores de alto riesgo y mediciones especiales
-- ============================================================================
-- Esta migración crea datos de prueba para Standard 1.1.5
-- Incluye: áreas, empleados, trabajadores Risk V, y mediciones especiales
-- Para: demo-integral.com

BEGIN;

DO $$
DECLARE
  v_tenant uuid;
  v_site uuid;
  v_area_radiacion uuid;
  v_area_quimicos uuid;
  v_area_temperaturas uuid;
  v_area_confinado1 uuid;
  v_area_confinado2 uuid;
  v_area_mineria uuid;
  v_area_bomberos uuid;
  v_area_inpec uuid;
  v_employee_ids uuid[];
  v_worker_id uuid;
  i int := 1;
BEGIN
  -- Obtener tenant demo-integral
  SELECT id INTO v_tenant
    FROM core.tenants
   WHERE email LIKE '%demo-integral%'
      OR coalesce(display_name, legal_name) ILIKE '%demo%integral%'
   LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE NOTICE 'Tenant demo-integral no encontrado. Saltando seed de alto riesgo.';
    RETURN;
  END IF;

  -- Verificar si ya existen datos
  IF EXISTS (
    SELECT 1 FROM sst.high_risk_workers
     WHERE tenant_id = v_tenant
       AND critical_activity_code = 'IONIZING_RADIATION'
       AND deleted_at IS NULL
  ) THEN
    RAISE NOTICE 'Datos de alto riesgo ya existen. Saltando seed.';
    RETURN;
  END IF;

  -- Obtener sitio principal
  SELECT id INTO v_site
    FROM core.sites
   WHERE tenant_id = v_tenant AND deleted_at IS NULL
   ORDER BY is_main DESC NULLS LAST, created_at
   LIMIT 1;

  IF v_site IS NULL THEN
    INSERT INTO core.sites (tenant_id, name, description, is_main)
    VALUES (v_tenant, 'Sede Principal', 'Sede principal para datos de prueba', true)
    RETURNING id INTO v_site;
  END IF;

  -- ========================================================================
  -- CREAR ÁREAS DE ALTO RIESGO
  -- ========================================================================

  -- Radiaciones Ionizantes
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Departamento de Radiología', 'Equipo de rayos X y radiaciones ionizantes')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_radiacion;
  IF v_area_radiacion IS NULL THEN
    SELECT id INTO v_area_radiacion FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Departamento de Radiología' LIMIT 1;
  END IF;

  -- Sustancias Cancerígenas
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Laboratorio Químico Avanzado', 'Síntesis y manipulación de sustancias cancerígenas')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_quimicos;
  IF v_area_quimicos IS NULL THEN
    SELECT id INTO v_area_quimicos FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Laboratorio Químico Avanzado' LIMIT 1;
  END IF;

  -- Altas Temperaturas
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Área de Fundición y Hornos', 'Exposición a temperaturas extremas > 50°C')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_temperaturas;
  IF v_area_temperaturas IS NULL THEN
    SELECT id INTO v_area_temperaturas FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Área de Fundición y Hornos' LIMIT 1;
  END IF;

  -- Espacios Confinados 1
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Mantenimiento de Tanques', 'Trabajo en espacios confinados para limpieza y reparación')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_confinado1;
  IF v_area_confinado1 IS NULL THEN
    SELECT id INTO v_area_confinado1 FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Mantenimiento de Tanques' LIMIT 1;
  END IF;

  -- Espacios Confinados 2
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Túneles y Alcantarillado', 'Trabajo en espacios confinados subterráneos')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_confinado2;
  IF v_area_confinado2 IS NULL THEN
    SELECT id INTO v_area_confinado2 FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Túneles y Alcantarillado' LIMIT 1;
  END IF;

  -- Minería Subterránea
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Mina Subterránea - Zona A', 'Operaciones mineras en socavones a profundidad > 1000m')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_mineria;
  IF v_area_mineria IS NULL THEN
    SELECT id INTO v_area_mineria FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Mina Subterránea - Zona A' LIMIT 1;
  END IF;

  -- Extinción de Incendios
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Estación de Bomberos', 'Personal de extinción de incendios')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_bomberos;
  IF v_area_bomberos IS NULL THEN
    SELECT id INTO v_area_bomberos FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Estación de Bomberos' LIMIT 1;
  END IF;

  -- Custodia Penitenciaria
  INSERT INTO core.areas (tenant_id, site_id, name, description)
  VALUES (v_tenant, v_site, 'Centro de Custodia - Pabellón A', 'Personal INPEC custodia de internos')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_area_inpec;
  IF v_area_inpec IS NULL THEN
    SELECT id INTO v_area_inpec FROM core.areas 
    WHERE tenant_id = v_tenant AND name = 'Centro de Custodia - Pabellón A' LIMIT 1;
  END IF;

  RAISE NOTICE '✓ 8 áreas de alto riesgo creadas/verificadas';

  -- ========================================================================
  -- CREAR EMPLEADOS CON ACTIVIDADES DE ALTO RIESGO
  -- ========================================================================

  -- Radiaciones (2 empleados)
  INSERT INTO hr.employees (tenant_id, site_id, area_id, document_type, first_name, last_name, document_number, employment_status)
  VALUES 
    (v_tenant, v_site, v_area_radiacion, 'CC', 'Carlos', 'Mendoza López', '1001100001', 'active'),
    (v_tenant, v_site, v_area_radiacion, 'CC', 'Patricia', 'Rodríguez García', '1001100002', 'active')
  ON CONFLICT DO NOTHING;

  -- Sustancias Cancerígenas (2 empleados)
  INSERT INTO hr.employees (tenant_id, site_id, area_id, document_type, first_name, last_name, document_number, employment_status)
  VALUES 
    (v_tenant, v_site, v_area_quimicos, 'CC', 'María', 'García Sánchez', '1001100003', 'active'),
    (v_tenant, v_site, v_area_quimicos, 'CC', 'Roberto', 'Flores Delgado', '1001100004', 'active')
  ON CONFLICT DO NOTHING;

  -- Altas Temperaturas (2 empleados)
  INSERT INTO hr.employees (tenant_id, site_id, area_id, document_type, first_name, last_name, document_number, employment_status)
  VALUES 
    (v_tenant, v_site, v_area_temperaturas, 'CC', 'Juan', 'López Peña', '1001100005', 'active'),
    (v_tenant, v_site, v_area_temperaturas, 'CC', 'Miguel', 'González Ruiz', '1001100006', 'active')
  ON CONFLICT DO NOTHING;

  -- Espacios Confinados (3 empleados)
  INSERT INTO hr.employees (tenant_id, site_id, area_id, document_type, first_name, last_name, document_number, employment_status)
  VALUES 
    (v_tenant, v_site, v_area_confinado1, 'CC', 'Luis', 'Martínez Colón', '1001100007', 'active'),
    (v_tenant, v_site, v_area_confinado2, 'CC', 'Diego', 'Herrera Campos', '1001100008', 'active'),
    (v_tenant, v_site, v_area_confinado1, 'CC', 'Oscar', 'Ramírez Acosta', '1001100009', 'active')
  ON CONFLICT DO NOTHING;

  -- Minería Subterránea (2 empleados)
  INSERT INTO hr.employees (tenant_id, site_id, area_id, document_type, first_name, last_name, document_number, employment_status)
  VALUES 
    (v_tenant, v_site, v_area_mineria, 'CC', 'Andrés', 'Córdoba Ossa', '1001100010', 'active'),
    (v_tenant, v_site, v_area_mineria, 'CC', 'Gustavo', 'Buitrago Silva', '1001100011', 'active')
  ON CONFLICT DO NOTHING;

  RAISE NOTICE '✓ 11 empleados de alto riesgo creados/verificados';

  -- ========================================================================
  -- CREAR TRABAJADORES DE ALTO RIESGO - RISK V
  -- ========================================================================

  -- Radiaciones Ionizantes
  INSERT INTO sst.high_risk_workers (
    tenant_id, employee_id, site_id, area_id, critical_activity_code, risk_level, start_date,
    pension_scheme, pension_entity, notes, status
  )
  SELECT v_tenant, e.id, v_site, v_area_radiacion, 'IONIZING_RADIATION', 'V', 
         current_date - (random() * 1800)::int * INTERVAL '1 day',
         'Pensión especial', 'Colpensiones', 
         'Técnico expuesto ocupacionalmente a radiaciones ionizantes', 'active'
  FROM hr.employees e
  WHERE e.tenant_id = v_tenant AND e.document_number IN ('1001100001', '1001100002')
    AND NOT EXISTS (SELECT 1 FROM sst.high_risk_workers WHERE employee_id = e.id AND deleted_at IS NULL)
  ON CONFLICT DO NOTHING;

  -- Sustancias Cancerígenas
  INSERT INTO sst.high_risk_workers (
    tenant_id, employee_id, site_id, area_id, critical_activity_code, risk_level, start_date,
    pension_scheme, pension_entity, notes, status
  )
  SELECT v_tenant, e.id, v_site, v_area_quimicos, 'HAZARDOUS_CHEMICALS', 'V',
         current_date - (random() * 1800)::int * INTERVAL '1 day',
         'Pensión especial', 'AFP Privada',
         'Trabajador expuesto a sustancias comprobadamente cancerígenas', 'active'
  FROM hr.employees e
  WHERE e.tenant_id = v_tenant AND e.document_number IN ('1001100003', '1001100004')
    AND NOT EXISTS (SELECT 1 FROM sst.high_risk_workers WHERE employee_id = e.id AND deleted_at IS NULL)
  ON CONFLICT DO NOTHING;

  -- Altas Temperaturas
  INSERT INTO sst.high_risk_workers (
    tenant_id, employee_id, site_id, area_id, critical_activity_code, risk_level, start_date,
    pension_scheme, pension_entity, notes, status
  )
  SELECT v_tenant, e.id, v_site, v_area_temperaturas, 'HEAT', 'V',
         current_date - (random() * 1800)::int * INTERVAL '1 day',
         'Pensión especial', 'Colpensiones',
         'Exposición prolongada a temperaturas > 50°C', 'active'
  FROM hr.employees e
  WHERE e.tenant_id = v_tenant AND e.document_number IN ('1001100005', '1001100006')
    AND NOT EXISTS (SELECT 1 FROM sst.high_risk_workers WHERE employee_id = e.id AND deleted_at IS NULL)
  ON CONFLICT DO NOTHING;

  -- Espacios Confinados
  INSERT INTO sst.high_risk_workers (
    tenant_id, employee_id, site_id, area_id, critical_activity_code, risk_level, start_date,
    pension_scheme, pension_entity, notes, status
  )
  SELECT v_tenant, e.id, v_site, 
         CASE WHEN e.document_number IN ('1001100007', '1001100009') THEN v_area_confinado1 ELSE v_area_confinado2 END,
         'CONFINED_SPACES', 'V',
         current_date - (random() * 1800)::int * INTERVAL '1 day',
         'Pensión especial', 'Colpensiones',
         'Operario especializado en espacios confinados', 'active'
  FROM hr.employees e
  WHERE e.tenant_id = v_tenant AND e.document_number IN ('1001100007', '1001100008', '1001100009')
    AND NOT EXISTS (SELECT 1 FROM sst.high_risk_workers WHERE employee_id = e.id AND deleted_at IS NULL)
  ON CONFLICT DO NOTHING;

  -- Minería Subterránea
  INSERT INTO sst.high_risk_workers (
    tenant_id, employee_id, site_id, area_id, critical_activity_code, risk_level, start_date,
    pension_scheme, pension_entity, notes, status
  )
  SELECT v_tenant, e.id, v_site, v_area_mineria, 'UNDERGROUND_MINING', 'V',
         current_date - (random() * 1800)::int * INTERVAL '1 day',
         'Pensión especial', 'Colpensiones',
         'Minero en socavones a profundidad > 1000m', 'active'
  FROM hr.employees e
  WHERE e.tenant_id = v_tenant AND e.document_number IN ('1001100010', '1001100011')
    AND NOT EXISTS (SELECT 1 FROM sst.high_risk_workers WHERE employee_id = e.id AND deleted_at IS NULL)
  ON CONFLICT DO NOTHING;

  RAISE NOTICE '✓ 11 trabajadores de alto riesgo (Risk V) creados/verificados';

  -- ========================================================================
  -- CREAR MEDICIONES ESPECIALES
  -- ========================================================================

  -- Para cada trabajador, crear 2-3 mediciones
  FOR v_worker_id IN (
    SELECT id FROM sst.high_risk_workers 
    WHERE tenant_id = v_tenant AND critical_activity_code = 'IONIZING_RADIATION' AND deleted_at IS NULL
  ) LOOP
    INSERT INTO sst.special_measurements (
      tenant_id, worker_id, measurement_type, measurement_date, next_date, provider, result, concept, notes
    ) VALUES 
      (v_tenant, v_worker_id, 'Dosimetría', current_date - 180, current_date + 185, 'Laboratorio Dosimétrico', '< 0.5 mSv', 'Dentro de límites', 'Monitoreo trimestral'),
      (v_tenant, v_worker_id, 'Audiometría', current_date - 365, current_date + 365, 'Centro Médico', 'Normal', 'Audición normal', 'Sin cambios'),
      (v_tenant, v_worker_id, 'Visión', current_date - 240, current_date + 120, 'Optometría', '20/20', 'Normal', 'Visión correcta');
  END LOOP;

  FOR v_worker_id IN (
    SELECT id FROM sst.high_risk_workers 
    WHERE tenant_id = v_tenant AND critical_activity_code = 'HAZARDOUS_CHEMICALS' AND deleted_at IS NULL
  ) LOOP
    INSERT INTO sst.special_measurements (
      tenant_id, worker_id, measurement_type, measurement_date, next_date, provider, result, concept, notes
    ) VALUES 
      (v_tenant, v_worker_id, 'Químicos', current_date - 120, current_date + 240, 'Laboratorio CEPA', 'Benceno < 0.1 ppm', 'Dentro de límites', 'Análisis de aire'),
      (v_tenant, v_worker_id, 'Espirometría', current_date - 60, current_date + 300, 'Centro Médico', 'FEV1 88%', 'Normal', 'Función pulmonar'),
      (v_tenant, v_worker_id, 'Audiometría', current_date - 200, current_date + 165, 'Audiología', '20 dB', 'Normal', 'Audición ocupacional');
  END LOOP;

  FOR v_worker_id IN (
    SELECT id FROM sst.high_risk_workers 
    WHERE tenant_id = v_tenant AND critical_activity_code = 'HEAT' AND deleted_at IS NULL
  ) LOOP
    INSERT INTO sst.special_measurements (
      tenant_id, worker_id, measurement_type, measurement_date, next_date, provider, result, concept, notes
    ) VALUES 
      (v_tenant, v_worker_id, 'Espirometría', current_date - 90, current_date + 270, 'Centro de Salud', 'FEV1 92%', 'Normal', 'Evaluación pulmonar'),
      (v_tenant, v_worker_id, 'Psicosocial', current_date - 150, current_date + 210, 'Psicólogo', 'Score 10/30', 'Bajo riesgo', 'Evaluación integral'),
      (v_tenant, v_worker_id, 'Ruido', current_date - 30, current_date + 330, 'Acústica', '85 dB', 'En límite', 'Exposición ocupacional');
  END LOOP;

  FOR v_worker_id IN (
    SELECT id FROM sst.high_risk_workers 
    WHERE tenant_id = v_tenant AND critical_activity_code = 'CONFINED_SPACES' AND deleted_at IS NULL
  ) LOOP
    INSERT INTO sst.special_measurements (
      tenant_id, worker_id, measurement_type, measurement_date, next_date, provider, result, concept, notes
    ) VALUES 
      (v_tenant, v_worker_id, 'Espirometría', current_date - 45, current_date + 315, 'Centro de Salud', 'FEV1 95%', 'Normal', 'Evaluación pulmonar'),
      (v_tenant, v_worker_id, 'Psicosocial', current_date - 120, current_date + 240, 'Psicólogo', 'Score 12/30', 'Bajo riesgo', 'Estrés ocupacional'),
      (v_tenant, v_worker_id, 'Visión', current_date - 210, current_date + 150, 'Optometría', '20/20', 'Normal', 'Visión correcta');
  END LOOP;

  FOR v_worker_id IN (
    SELECT id FROM sst.high_risk_workers 
    WHERE tenant_id = v_tenant AND critical_activity_code = 'UNDERGROUND_MINING' AND deleted_at IS NULL
  ) LOOP
    INSERT INTO sst.special_measurements (
      tenant_id, worker_id, measurement_type, measurement_date, next_date, provider, result, concept, notes
    ) VALUES 
      (v_tenant, v_worker_id, 'Espirometría', current_date - 75, current_date + 285, 'Centro Médico Minero', 'FEV1 90%', 'Normal', 'Función pulmonar en altura'),
      (v_tenant, v_worker_id, 'Audiometría', current_date - 180, current_date + 180, 'Audiología', '25 dB', 'Normal', 'Audición en ambiente ruidoso'),
      (v_tenant, v_worker_id, 'Visión', current_date - 150, current_date + 210, 'Optometría', '20/30', 'Normal', 'Visión en profundidad');
  END LOOP;

  RAISE NOTICE '✓ Mediciones especiales creadas (33 registros)';

  RAISE NOTICE '';
  RAISE NOTICE '════════════════════════════════════════════════════════════';
  RAISE NOTICE '✓✓✓ SEED DE ALTO RIESGO COMPLETADO EXITOSAMENTE ✓✓✓';
  RAISE NOTICE '════════════════════════════════════════════════════════════';
  RAISE NOTICE '✓ 8 Áreas de alto riesgo';
  RAISE NOTICE '✓ 11 Empleados con actividades especiales';
  RAISE NOTICE '✓ 11 Trabajadores Riesgo V';
  RAISE NOTICE '✓ 33 Mediciones especiales';
  RAISE NOTICE '';

END $$;

COMMIT;
