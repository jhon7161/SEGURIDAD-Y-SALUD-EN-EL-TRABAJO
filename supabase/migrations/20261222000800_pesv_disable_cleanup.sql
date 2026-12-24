-- ============================================================================
-- VAMOSTIO · PESV: limpieza de pendientes del calendario al deshabilitar el módulo
-- Reemplaza app.compliance_sync_pesv_sources para que, cuando el feature PESV no
-- esté habilitado para la empresa, elimine las obligaciones pendientes/en curso
-- generadas por fuentes PESV (source_type LIKE 'pesv%') de la vigencia consultada
-- y conserve las cumplidas o anuladas como histórico.
-- ============================================================================
BEGIN;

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
    -- El módulo PESV fue deshabilitado: retira pendientes generados por PESV
    -- en la vigencia consultada y conserva cumplidas/anuladas como histórico.
    DELETE FROM compliance.instances
     WHERE tenant_id = p_tenant_id
       AND year = p_year
       AND source_type LIKE 'pesv%'
       AND status IN ('pending', 'in_progress');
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


GRANT EXECUTE ON FUNCTION app.compliance_sync_pesv_sources(uuid, integer) TO app_backend;

COMMIT;
