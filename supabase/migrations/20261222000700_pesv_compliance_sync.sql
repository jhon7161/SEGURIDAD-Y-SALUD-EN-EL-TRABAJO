-- ============================================================================
-- VAMOSTIO · Sincronización PESV con Cumplimiento anual y habilitación del módulo
-- - app.compliance_materialize_year omite plantillas PESV si la empresa no
--   tiene habilitado el módulo.
-- - app.compliance_sync_pesv_sources sincroniza licencias, documentos,
--   mantenimientos, actividades del plan, capacitaciones y revisión de rutas.
-- ============================================================================
BEGIN;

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
  v_month_names text[] := ARRAY['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
BEGIN
  IF p_tenant_id IS NULL OR p_year IS NULL THEN
    RETURN 0;
  END IF;

  -- Plantillas anuales activas (PESV solo si el módulo está habilitado).
  FOR rec IN
    SELECT * FROM compliance.templates t
     WHERE t.active AND t.recurrence = 'annual'
       AND (t.area <> 'pesv' OR app.tenant_feature_enabled('pesv'))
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

  -- Plantillas mensuales activas.
  FOR rec IN
    SELECT * FROM compliance.templates t
     WHERE t.active AND t.recurrence = 'monthly'
       AND (t.area <> 'pesv' OR app.tenant_feature_enabled('pesv'))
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

CREATE OR REPLACE FUNCTION app.compliance_sync_pesv_sources(
  p_tenant_id uuid,
  p_year integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer := 0;
  v_added integer := 0;
BEGIN
  IF p_tenant_id IS NULL OR p_year IS NULL OR p_year < 2020 THEN
    RETURN 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.tenant_features
     WHERE tenant_id = p_tenant_id AND feature_code = 'pesv' AND enabled = true
  ) THEN
    RETURN 0;
  END IF;

  -- A. Licencias de conducción
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_licencia_conduccion',
    '',
    p_year,
    'pesv',
    'Licencias de conducción',
    'Renovar licencia de conducción · ' || d.full_name ||
      CASE WHEN array_length(d.license_categories, 1) > 0
           THEN ' (' || array_to_string(d.license_categories, ', ') || ')'
           ELSE '' END,
    'La licencia de conducción vence el ' || to_char(d.license_expiry_date, 'DD/MM/YYYY') ||
      '. Verifica categorías y restricciones y adjunta el soporte renovado.',
    'Decreto 1252 de 2021 y Resolución 40595 de 2022',
    'Conductores y licencias de conducción',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv_driver_license',
    'pesv_driver_license:' || d.id::text || ':' || to_char(d.license_expiry_date, 'YYYYMMDD'),
    '/app/pesv?tab=drivers',
    '["Revisa la licencia vigente y sus categorías.","Agenda la renovación ante la autoridad de tránsito.","Adjunta la licencia renovada y actualiza el conductor."]'::jsonb,
    'Licencia de conducción vigente y soporte PDF.',
    d.license_expiry_date,
    d.license_expiry_date,
    d.full_name,
    'pending'
  FROM pesv.drivers d
  WHERE d.tenant_id = p_tenant_id
    AND d.status <> 'inactive'
    AND d.license_expiry_date IS NOT NULL
    AND EXTRACT(YEAR FROM d.license_expiry_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_driver_license'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1 FROM pesv.drivers d
        WHERE d.tenant_id = p_tenant_id
          AND d.status <> 'inactive'
          AND d.license_expiry_date IS NOT NULL
          AND 'pesv_driver_license:' || d.id::text || ':' || to_char(d.license_expiry_date, 'YYYYMMDD') = i.source_key
     );

  -- B. Documentos de vehículos (SOAT, tecnomecánica, seguros, etc.)
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_documento_vehiculo',
    '',
    p_year,
    v.site_id,
    'pesv',
    'Documentos de vehículos',
    CASE vd.document_type
      WHEN 'soat' THEN 'Renovar SOAT'
      WHEN 'tecnomecanica' THEN 'Renovar revisión técnico-mecánica'
      WHEN 'seguro_todo_riesgo' THEN 'Renovar seguro todo riesgo'
      WHEN 'seguro_responsabilidad_civil' THEN 'Renovar seguro de responsabilidad civil'
      WHEN 'tarjeta_circulacion' THEN 'Actualizar tarjeta de circulación'
      WHEN 'permiso_transporte' THEN 'Renovar permiso de transporte'
      ELSE 'Renovar documento vehicular'
    END || ' · ' || v.plate || ' (' || v.vehicle_type || ')',
    'El documento vence el ' || to_char(vd.expiry_date, 'DD/MM/YYYY') ||
      CASE WHEN vd.policy_number IS NOT NULL THEN '. Póliza o número: ' || vd.policy_number ELSE '' END ||
      '. Adjunta el soporte renovado y actualiza la fecha de vigencia.',
    'Decreto 1252 de 2021 y Resolución 40595 de 2022',
    'Documentación vehicular vigente',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv_vehicle_doc',
    'pesv_vehicle_doc:' || vd.id::text || ':' || to_char(vd.expiry_date, 'YYYYMMDD'),
    '/app/pesv?tab=documents',
    '["Verifica la fecha de vencimiento y los datos de la póliza.","Tramita la renovación con la aseguradora o entidad correspondiente.","Adjunta el nuevo documento y actualiza su vigencia."]'::jsonb,
    'Documento vehicular vigente y soporte PDF.',
    vd.expiry_date,
    vd.expiry_date,
    'SST / Gestión de flota',
    'pending'
  FROM pesv.vehicle_documents vd
  JOIN pesv.vehicles v ON v.id = vd.vehicle_id AND v.tenant_id = vd.tenant_id AND v.status <> 'retired'
  WHERE vd.tenant_id = p_tenant_id
    AND EXTRACT(YEAR FROM vd.expiry_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_vehicle_doc'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1
         FROM pesv.vehicle_documents vd
         JOIN pesv.vehicles v ON v.id = vd.vehicle_id AND v.tenant_id = vd.tenant_id AND v.status <> 'retired'
        WHERE vd.tenant_id = p_tenant_id
          AND 'pesv_vehicle_doc:' || vd.id::text || ':' || to_char(vd.expiry_date, 'YYYYMMDD') = i.source_key
     );

  -- C. Próximo mantenimiento por vehículo (último registro con próxima fecha)
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_mantenimiento',
    '',
    p_year,
    v.site_id,
    'pesv',
    'Mantenimiento de vehículos',
    CASE vm.maintenance_type
      WHEN 'correctivo' THEN 'Mantenimiento correctivo'
      WHEN 'inspeccion' THEN 'Inspección mecánica'
      ELSE 'Mantenimiento preventivo'
    END || ' · ' || v.plate || ' (' || v.brand || ' ' || v.model || ')',
    'Próximo mantenimiento programado para el ' || to_char(vm.next_date, 'DD/MM/YYYY') ||
      COALESCE(' · ' || vm.actions, '') || '. Registra el servicio y la próxima fecha.',
    'Resolución 0312 de 2019 y Resolución 40595 de 2022',
    'Mantenimiento preventivo vehicular',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'pesv_maintenance',
    'pesv_maintenance:' || vm.id::text || ':' || to_char(vm.next_date, 'YYYYMMDD'),
    '/app/pesv?tab=maintenance',
    '["Revisa el plan de mantenimiento y el odómetro del vehículo.","Agenda y ejecuta el mantenimiento con el taller autorizado.","Registra el mantenimiento y adjunta la evidencia."]'::jsonb,
    'Factura o certificado de mantenimiento y próxima fecha.',
    vm.next_date,
    vm.next_date,
    'SST / Mantenimiento',
    'pending'
  FROM (
    SELECT DISTINCT ON (vm.vehicle_id)
      vm.*
      FROM pesv.vehicle_maintenance vm
     WHERE vm.tenant_id = p_tenant_id
       AND vm.next_date IS NOT NULL
     ORDER BY vm.vehicle_id, vm.performed_date DESC, vm.created_at DESC
  ) vm
  JOIN pesv.vehicles v ON v.id = vm.vehicle_id AND v.tenant_id = p_tenant_id AND v.status <> 'retired'
  WHERE EXTRACT(YEAR FROM vm.next_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_maintenance'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1
         FROM (
           SELECT DISTINCT ON (vm.vehicle_id)
             vm.id, vm.vehicle_id, vm.next_date
             FROM pesv.vehicle_maintenance vm
            WHERE vm.tenant_id = p_tenant_id
              AND vm.next_date IS NOT NULL
            ORDER BY vm.vehicle_id, vm.performed_date DESC, vm.created_at DESC
         ) current_vm
         JOIN pesv.vehicles v ON v.id = current_vm.vehicle_id
        WHERE 'pesv_maintenance:' || current_vm.id::text || ':' || to_char(current_vm.next_date, 'YYYYMMDD') = i.source_key
          AND v.tenant_id = p_tenant_id AND v.status <> 'retired'
     );

  -- D. Actividades del plan PESV
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_user_id,
    responsible_employee_id, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_actividad_plan',
    '',
    p_year,
    'pesv',
    'Plan PESV · ' || initcap(a.component),
    'PESV · ' || a.title,
    COALESCE(NULLIF(a.description, ''), 'Actividad del Plan Estratégico de Seguridad Vial.'),
    'Decreto 1252 de 2021 y Resolución 40595 de 2022',
    'Metodología PESV',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv_plan_activity',
    'pesv_plan_activity:' || a.id::text,
    '/app/pesv?tab=plan',
    '["Revisa la actividad y sus responsables.","Ejecuta las acciones y registra el avance.","Adjunta la evidencia y completa la actividad en el Plan PESV."]'::jsonb,
    COALESCE(NULLIF(a.evidence_name, ''), 'Evidencia de la actividad del Plan PESV.'),
    a.due_date,
    a.due_date,
    a.responsible_user_id,
    a.responsible_employee_id,
    COALESCE(NULLIF(a.responsible_name, ''), 'Coordinación SST'),
    'pending'
  FROM pesv.plan_activities a
  JOIN pesv.plans pl ON pl.id = a.plan_id AND pl.tenant_id = a.tenant_id
  WHERE a.tenant_id = p_tenant_id
    AND a.due_date IS NOT NULL
    AND a.status IN ('pending', 'in_progress')
    AND EXTRACT(YEAR FROM a.due_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  UPDATE compliance.instances i
     SET due_date = a.due_date,
         original_due_date = a.due_date,
         title = 'PESV · ' || a.title,
         updated_at = now()
    FROM pesv.plan_activities a
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_plan_activity'
     AND i.source_key = 'pesv_plan_activity:' || a.id::text
     AND i.status IN ('pending', 'in_progress')
     AND a.due_date IS NOT NULL
     AND i.due_date = i.original_due_date
     AND a.due_date <> i.due_date;

  WITH src AS (
    SELECT 'pesv_plan_activity:' || a.id::text AS source_key, a.status, a.updated_at
      FROM pesv.plan_activities a
     WHERE a.tenant_id = p_tenant_id
       AND a.status IN ('done', 'cancelled')
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = CASE WHEN s.status = 'cancelled' THEN 'not_applicable' ELSE 'done' END,
           justification = CASE WHEN s.status = 'cancelled'
                                THEN 'La actividad del Plan PESV fue cancelada en su módulo.'
                                ELSE NULL END,
           completed_at = CASE WHEN s.status = 'cancelled' THEN NULL ELSE s.updated_at END,
           completed_by = NULL,
           updated_at = now()
      FROM src s
     WHERE i.tenant_id = p_tenant_id
       AND i.source_type = 'pesv_plan_activity'
       AND i.source_key = s.source_key
       AND i.status IN ('pending', 'in_progress')
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: actividad del Plan PESV actualizada.',
         '{"source":"pesv_plan_activity"}'::jsonb
    FROM upd;

  -- E. Vencimiento de capacitaciones PESV
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_capacitacion',
    '',
    p_year,
    'pesv',
    'Capacitación vial',
    'Renovar capacitación PESV · ' || t.title,
    'La capacitación vence el ' || to_char(t.expiry_date, 'DD/MM/YYYY') ||
      '. Programa la actualización de los conductores y adjunta el certificado.',
    'Decreto 1252 de 2021 y Resolución 40595 de 2022',
    'Capacitación en seguridad vial',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv_training_expiry',
    'pesv_training:' || t.id::text || ':' || to_char(t.expiry_date, 'YYYYMMDD'),
    '/app/pesv?tab=trainings',
    '["Revisa los conductores que requieren renovación.","Programa y ejecuta la capacitación.","Adjunta el certificado y actualiza la vigencia."]'::jsonb,
    'Certificado de capacitación en seguridad vial.',
    t.expiry_date,
    t.expiry_date,
    'SST / Talento Humano',
    'pending'
  FROM pesv.trainings t
  WHERE t.tenant_id = p_tenant_id
    AND t.expiry_date IS NOT NULL
    AND EXTRACT(YEAR FROM t.expiry_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_training_expiry'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1 FROM pesv.trainings t
        WHERE t.tenant_id = p_tenant_id
          AND t.expiry_date IS NOT NULL
          AND 'pesv_training:' || t.id::text || ':' || to_char(t.expiry_date, 'YYYYMMDD') = i.source_key
     );

  -- F. Revisión de matriz de riesgo de rutas
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title, description,
    legal_norm, legal_article, legal_url, source_type, source_key, action_path,
    steps, evidence_hint, due_date, original_due_date, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'pesv_revision_ruta',
    '',
    p_year,
    'pesv',
    'Rutas y matriz de riesgo',
    'Revisar matriz de riesgo de ruta · ' || r.code || ' ' || r.name,
    'La ruta requiere revisión el ' || to_char(r.review_date, 'DD/MM/YYYY') ||
      '. Actualiza riesgos, controles, velocidades y autorizaciones.',
    'Decreto 1252 de 2021 y Resolución 40595 de 2022',
    'Matriz de riesgo vial',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'pesv_route_review',
    'pesv_route_review:' || r.id::text || ':' || to_char(r.review_date, 'YYYYMMDD'),
    '/app/pesv?tab=routes',
    '["Revisa las condiciones viales y de seguridad de la ruta.","Actualiza controles, velocidades y puntos de descanso.","Adjunta la matriz de riesgo revisada y aprueba la ruta."]'::jsonb,
    'Matriz de riesgo de la ruta actualizada y aprobada.',
    r.review_date,
    r.review_date,
    'SST / Coordinación PESV',
    'pending'
  FROM pesv.routes r
  WHERE r.tenant_id = p_tenant_id
    AND r.approval_status <> 'suspended'
    AND r.review_date IS NOT NULL
    AND EXTRACT(YEAR FROM r.review_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'pesv_route_review'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1 FROM pesv.routes r
        WHERE r.tenant_id = p_tenant_id
          AND r.approval_status <> 'suspended'
          AND r.review_date IS NOT NULL
          AND 'pesv_route_review:' || r.id::text || ':' || to_char(r.review_date, 'YYYYMMDD') = i.source_key
     );

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION app.compliance_materialize_year(uuid, integer) TO app_backend;
GRANT EXECUTE ON FUNCTION app.compliance_sync_pesv_sources(uuid, integer) TO app_backend;

COMMIT;
