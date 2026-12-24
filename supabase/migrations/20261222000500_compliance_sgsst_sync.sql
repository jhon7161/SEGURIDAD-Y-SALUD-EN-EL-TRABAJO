-- ============================================================================
-- VAMOSTIO · Sincronización SGSST con el calendario de Cumplimiento anual
-- - Reuniones mensuales del COPASST.
-- - Inspecciones planeadas mensuales y simulacro anual de emergencias.
-- - Próximas elecciones y conformación de comités.
-- - Exámenes médicos ocupacionales periódicos (next_exam_date).
-- - EMO post-incapacidad cuando el colaborador acumula 30+ días en el año.
-- - Registros de gestión SST pendientes (inspecciones, mantenimiento, etc.).
-- - Inspecciones abiertas de comités, simulacros programados, inspecciones EPP
--   especiales y mantenimientos/inspecciones de equipos con próxima fecha.
-- La sincronización es idempotente y conserva el historial ya completado.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Plantillas base adicionales
-- ---------------------------------------------------------------------------
INSERT INTO compliance.templates (
  code, area, category, title, description, legal_norm, legal_article,
  legal_url, source_type, source_key, responsible_role, default_due_month,
  default_due_day, recurrence, evidence_hint, action_path, steps, sort_order
)
VALUES
  (
    'copasst_reunion_mensual', 'sst', 'COPASST',
    'Reunión mensual del COPASST',
    'El COPASST debe reunirse mensualmente y dejar acta con quórum, asistentes, temas y compromisos.',
    'Decreto 1072 de 2015 y Resolución 2013 de 1986', 'Art. 2.2.4.6.8',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'sst', 'copasst-meeting', 'sst_manager', NULL, NULL, 'monthly',
    'Acta firmada con quórum, asistentes, temas tratados y compromisos.',
    '/app/sst/personas/comites',
    '["Convoca a los integrantes del COPASST.","Registra la reunión en Comités y elecciones con quórum y temas.","Verifica el acta generada o adjunta el acta firmada."]'::jsonb,
    5
  ),
  (
    'inspeccion_mensual_sgsst', 'sst', 'Inspecciones',
    'Inspecciones planeadas del mes',
    'Programa y ejecuta las inspecciones de seguridad del mes (áreas, botiquines, extintores, gabinetes, camillas, kits de derrames y equipos especiales) y deja evidencia de cierre.',
    'Resolución 0312 de 2019 y Decreto 1072 de 2015', 'Estándar 4.2.4 y programa de inspecciones',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'sst', 'sgsst-monthly-inspection', 'sst_manager', NULL, NULL, 'monthly',
    'Registro de inspección con checklist, hallazgos, acciones, responsables y evidencia.',
    '/app/sst/inspecciones',
    '["Revisa el programa y los frentes de inspección del mes.","Ejecuta las inspecciones planeadas y registra hallazgos.","Define acciones, responsables y fechas de cierre.","Adjunta la evidencia y cierra la obligación."]'::jsonb,
    15
  ),
  (
    'emergencia_simulacro_anual', 'sst', 'Emergencias',
    'Simulacro anual de emergencias',
    'Realiza al menos un simulacro anual, evalúa tiempos, participantes, hallazgos y plan de mejora, y conserva la evidencia.',
    'Decreto 1072 de 2015 y Resolución 0312 de 2019', 'Plan de emergencias y simulacros',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'sst', 'annual-emergency-drill', 'sst_manager', 10, 31, 'annual',
    'Acta, lista de participantes, fotografías, evaluación del simulacro y plan de acción.',
    '/app/sst/emergencias',
    '["Programa el simulacro con escenario, participantes y fecha.","Ejecuta el simulacro y registra tiempos y hallazgos.","Define acciones de mejora y adjunta la evidencia."]'::jsonb,
    25
  )
ON CONFLICT (code) DO UPDATE SET
  area = EXCLUDED.area,
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  legal_norm = EXCLUDED.legal_norm,
  legal_article = EXCLUDED.legal_article,
  legal_url = EXCLUDED.legal_url,
  source_type = EXCLUDED.source_type,
  source_key = EXCLUDED.source_key,
  responsible_role = EXCLUDED.responsible_role,
  default_due_month = EXCLUDED.default_due_month,
  default_due_day = EXCLUDED.default_due_day,
  recurrence = EXCLUDED.recurrence,
  evidence_hint = EXCLUDED.evidence_hint,
  action_path = EXCLUDED.action_path,
  steps = EXCLUDED.steps,
  active = true,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 2. Sincronización de fuentes SGSST hacia compliance.instances
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.compliance_sync_sgsst_sources(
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

  -- -------------------------------------------------------------------------
  -- A. Reuniones de comités: marcan cumplida la obligación mensual
  --    (COPASST y Comité de Convivencia Laboral) cuando existe reunión realizada.
  -- -------------------------------------------------------------------------
  WITH matched AS (
    SELECT i.id AS instance_id,
           min(m.created_at) AS completed_at
      FROM compliance.instances i
      JOIN sst.committees c
        ON c.tenant_id = i.tenant_id
       AND c.deleted_at IS NULL
       AND c.type = CASE
             WHEN i.template_code = 'copasst_reunion_mensual' THEN 'copasst'::sst.committee_type
             ELSE 'convivencia'::sst.committee_type
           END
      JOIN sst.committee_meetings m
        ON m.committee_id = c.id
       AND m.tenant_id = i.tenant_id
       AND m.deleted_at IS NULL
       AND m.status = 'held'
       AND EXTRACT(YEAR FROM m.meeting_date)::int = i.year
       AND EXTRACT(MONTH FROM m.meeting_date)::int = EXTRACT(MONTH FROM i.due_date)::int
     WHERE i.tenant_id = p_tenant_id
       AND i.year = p_year
       AND i.template_code IN ('copasst_reunion_mensual', 'convivencia_reunion_mensual')
       AND i.status IN ('pending', 'in_progress')
     GROUP BY i.id
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = 'done',
           completed_at = COALESCE(m.completed_at, now()),
           completed_by = NULL,
           justification = NULL,
           updated_at = now()
      FROM matched m
     WHERE i.id = m.instance_id
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: reunión del comité registrada con acta.',
         '{"source":"committee_meeting"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- B. Inspecciones mensuales: se cumplen con una inspección registrada en el mes.
  -- -------------------------------------------------------------------------
  WITH inspections AS (
    SELECT EXTRACT(YEAR FROM COALESCE(r.start_date, r.due_date, r.created_at::date))::int AS y,
           EXTRACT(MONTH FROM COALESCE(r.start_date, r.due_date, r.created_at::date))::int AS m
      FROM sst.management_records r
     WHERE r.tenant_id = p_tenant_id
       AND r.deleted_at IS NULL
       AND r.record_type = 'inspeccion'
    UNION
    SELECT EXTRACT(YEAR FROM ci.inspection_date)::int,
           EXTRACT(MONTH FROM ci.inspection_date)::int
      FROM sst.committee_inspections ci
     WHERE ci.tenant_id = p_tenant_id
       AND ci.deleted_at IS NULL
  ),
  matched AS (
    SELECT i.id AS instance_id, max(now()) AS completed_at
      FROM compliance.instances i
      JOIN inspections x
        ON x.y = i.year
       AND x.m = EXTRACT(MONTH FROM i.due_date)::int
     WHERE i.tenant_id = p_tenant_id
       AND i.year = p_year
       AND i.template_code = 'inspeccion_mensual_sgsst'
       AND i.status IN ('pending', 'in_progress')
     GROUP BY i.id
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = 'done',
           completed_at = COALESCE(m.completed_at, now()),
           completed_by = NULL,
           justification = NULL,
           updated_at = now()
      FROM matched m
     WHERE i.id = m.instance_id
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: inspección del mes registrada.',
         '{"source":"monthly_inspection"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- C. Simulacro anual: se cumple con un simulacro ejecutado en el año.
  -- -------------------------------------------------------------------------
  WITH matched AS (
    SELECT i.id AS instance_id, min(COALESCE(d.executed_at, d.updated_at)) AS completed_at
      FROM compliance.instances i
      JOIN sst.emergency_drills d
        ON d.tenant_id = i.tenant_id
       AND d.deleted_at IS NULL
       AND d.status = 'executed'
       AND EXTRACT(YEAR FROM COALESCE(d.executed_at::date, d.scheduled_date))::int = i.year
     WHERE i.tenant_id = p_tenant_id
       AND i.year = p_year
       AND i.template_code = 'emergencia_simulacro_anual'
       AND i.status IN ('pending', 'in_progress')
     GROUP BY i.id
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = 'done',
           completed_at = COALESCE(m.completed_at, now()),
           completed_by = NULL,
           justification = NULL,
           updated_at = now()
      FROM matched m
     WHERE i.id = m.instance_id
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: simulacro de emergencias ejecutado.',
         '{"source":"emergency_drill"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- D. Próximas elecciones de comités (60 días antes del fin del período)
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'eleccion_' || c.type::text,
    '',
    p_year,
    'sst',
    'Comités y elecciones',
    'Preparar elecciones · ' ||
      CASE c.type WHEN 'copasst' THEN 'COPASST' ELSE 'Comité de Convivencia Laboral' END ||
      ' ' || (EXTRACT(YEAR FROM c.period_end)::int + 1),
    'El período del comité finaliza el ' || to_char(c.period_end, 'DD/MM/YYYY') ||
      '. Programa y ejecuta la renovación antes del vencimiento para no interrumpir su funcionamiento.',
    CASE c.type
      WHEN 'copasst' THEN 'Decreto 1072 de 2015 y Resolución 2013 de 1986'
      ELSE 'Resolución 3461 de 2025'
    END,
    'Elecciones y conformación del comité',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'committee_election',
    'election:' || c.id::text || ':' || to_char(c.period_end, 'YYYYMMDD'),
    '/app/sst/personas/comites',
    '["Conforma el cronograma electoral y divulga la convocatoria.","Abre postulaciones y revisa requisitos de los candidatos.","Realiza la votación y cierra el escrutinio.","Conforma el nuevo comité y registra el acta."]'::jsonb,
    'Acta de elección y de conformación del nuevo comité.',
    (c.period_end - 60)::date,
    (c.period_end - 60)::date,
    'Coordinación SST / Talento Humano',
    'pending'
  FROM sst.committees c
  WHERE c.tenant_id = p_tenant_id
    AND c.deleted_at IS NULL
    AND c.status = 'conformed'
    AND EXTRACT(YEAR FROM (c.period_end - 60))::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  UPDATE compliance.instances i
     SET due_date = (c.period_end - 60)::date,
         original_due_date = (c.period_end - 60)::date,
         updated_at = now()
    FROM sst.committees c
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'committee_election'
     AND i.source_key = 'election:' || c.id::text || ':' || to_char(c.period_end, 'YYYYMMDD')
     AND i.status IN ('pending', 'in_progress')
     AND i.due_date = i.original_due_date
     AND i.due_date <> (c.period_end - 60)::date;

  -- Si no existe un comité vigente para el año consultado, crear la tarea de conformación.
  IF p_year >= EXTRACT(YEAR FROM CURRENT_DATE)::int THEN
    INSERT INTO compliance.instances (
      tenant_id, template_code, period_key, year, area, category, title,
      description, legal_norm, legal_article, legal_url, source_type, source_key,
      action_path, steps, evidence_hint, due_date, original_due_date,
      responsible_name, status
    )
    SELECT
      p_tenant_id,
      'conformar_' || t.type::text,
      '',
      p_year,
      'sst',
      'Comités y elecciones',
      'Conformar ' || t.label || ' · vigencia ' || p_year,
      'No hay un comité vigente que cubra la vigencia ' || p_year ||
        '. Crea el comité, abre postulaciones, realiza la votación y conforma sus integrantes.',
      CASE t.type
        WHEN 'copasst' THEN 'Decreto 1072 de 2015 y Resolución 2013 de 1986'
        ELSE 'Resolución 3461 de 2025'
      END,
      'Conformación del comité',
      'https://www.funcionpublica.gov.co/eva/gestornormativo/',
      'committee_election',
      'conformar:' || t.type::text || ':' || p_year,
      '/app/sst/personas/comites',
      '["Crea el comité del período en Comités y elecciones.","Abre postulaciones y aprueba candidatos.","Realiza la votación y cierra el escrutinio.","Conforma el comité y conserva el acta."]'::jsonb,
      'Acta de conformación del comité.',
      make_date(p_year, 3, 31),
      make_date(p_year, 3, 31),
      'Coordinación SST / Talento Humano',
      'pending'
    FROM (
      VALUES
        ('copasst'::sst.committee_type, 'COPASST'),
        ('convivencia'::sst.committee_type, 'Comité de Convivencia Laboral')
    ) AS t(type, label)
    WHERE NOT EXISTS (
      SELECT 1
        FROM sst.committees c
       WHERE c.tenant_id = p_tenant_id
         AND c.type = t.type
         AND c.deleted_at IS NULL
         AND c.status NOT IN ('cancelled')
         AND c.period_start <= make_date(p_year, 12, 31)
         AND c.period_end >= make_date(p_year, 1, 1)
    )
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_added = ROW_COUNT;
    v_count := v_count + v_added;
  END IF;

  -- -------------------------------------------------------------------------
  -- E. Exámenes médicos ocupacionales: próximo examen por colaborador y tipo
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT DISTINCT ON (oe.employee_id, oe.exam_type)
    p_tenant_id,
    'emo_examen',
    '',
    p_year,
    COALESCE(oe.site_id, e.site_id),
    'sst',
    'Exámenes médicos ocupacionales',
    CASE oe.exam_type::text
      WHEN 'periodica' THEN 'Examen médico periódico'
      WHEN 'ingreso' THEN 'Control de examen de ingreso'
      WHEN 'reubicacion' THEN 'Seguimiento de examen de reubicación'
      WHEN 'post_incapacidad' THEN 'Control de examen post-incapacidad'
      ELSE 'Examen médico ocupacional'
    END || ' · ' || trim(e.first_name || ' ' || COALESCE(e.last_name, '')),
    'Próximo examen programado para el ' || to_char(oe.next_exam_date, 'DD/MM/YYYY') ||
      '. Agenda la cita, verifica la asistencia y registra el certificado con el próximo control.',
    'Resolución 1843 de 2025 y Resolución 0312 de 2019',
    'Exámenes médicos ocupacionales',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'emo_exam',
    'emo_exam:' || oe.id::text || ':' || to_char(oe.next_exam_date, 'YYYYMMDD'),
    '/app/sst/salud/emo',
    '["Agenda el examen médico ocupacional del colaborador.","Verifica la asistencia y registra el certificado con concepto de aptitud.","Actualiza la próxima fecha de examen y adjunta la evidencia."]'::jsonb,
    'Certificado del EMO con concepto de aptitud y próxima fecha de control.',
    oe.next_exam_date,
    oe.next_exam_date,
    'SST / Medicina laboral',
    'pending'
  FROM sst.occupational_exams oe
  JOIN hr.employees e ON e.id = oe.employee_id AND e.deleted_at IS NULL
  WHERE oe.tenant_id = p_tenant_id
    AND oe.deleted_at IS NULL
    AND oe.next_exam_date IS NOT NULL
    AND EXTRACT(YEAR FROM oe.next_exam_date)::int = p_year
  ORDER BY oe.employee_id, oe.exam_type, COALESCE(oe.performed_date, oe.scheduled_date, oe.created_at::date) DESC, oe.created_at DESC
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  -- Limpiar recordatorios de exámenes que ya fueron reprogramados (pendientes obsoletos).
  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'emo_exam'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1
         FROM sst.occupational_exams oe
        WHERE oe.tenant_id = p_tenant_id
          AND oe.deleted_at IS NULL
          AND oe.next_exam_date IS NOT NULL
          AND 'emo_exam:' || oe.id::text || ':' || to_char(oe.next_exam_date, 'YYYYMMDD') = i.source_key
     );

  -- -------------------------------------------------------------------------
  -- F. EMO post-incapacidad: 30 o más días de incapacidad aprobada en el año
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'emo_post_incapacidad',
    '',
    p_year,
    e.site_id,
    'sst',
    'EMO post-incapacidad',
    'EMO post-incapacidad · ' || trim(e.first_name || ' ' || COALESCE(e.last_name, '')) || ' (' || incap.days || ' días)',
    'El colaborador acumula ' || incap.days || ' días de incapacidad aprobada en ' || p_year ||
      '. Programa la evaluación médica ocupacional de reincorporación antes del retorno laboral.',
    'Resolución 1843 de 2025 y Resolución 0312 de 2019',
    'Reincorporación laboral después de incapacidad',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/',
    'post_incapacidad',
    'post_incapacidad:' || incap.employee_id::text || ':' || p_year,
    '/app/sst/salud/emo',
    '["Revisa las incapacidades aprobadas y el certificado médico.","Programa el EMO post-incapacidad antes del reintegro.","Registra el concepto de aptitud y las restricciones o recomendaciones.","Adjunta la evidencia y cierra la obligación."]'::jsonb,
    'Concepto de aptitud del examen médico ocupacional post-incapacidad.',
    LEAST(incap.last_end + 1, make_date(p_year, 12, 31)),
    LEAST(incap.last_end + 1, make_date(p_year, 12, 31)),
    'SST / Medicina laboral',
    'pending'
  FROM (
    SELECT er.employee_id,
           sum((er.end_date - er.start_date + 1))::int AS days,
           max(er.end_date) AS last_end
      FROM hr.employee_requests er
      JOIN hr.employees e ON e.id = er.employee_id AND e.deleted_at IS NULL
     WHERE er.tenant_id = p_tenant_id
       AND er.deleted_at IS NULL
       AND er.request_type = 'incapacidad'
       AND er.status = 'approved'
       AND er.start_date IS NOT NULL
       AND er.end_date IS NOT NULL
       AND EXTRACT(YEAR FROM er.end_date)::int = p_year
     GROUP BY er.employee_id
    HAVING sum((er.end_date - er.start_date + 1)) >= 30
  ) incap
  JOIN hr.employees e ON e.id = incap.employee_id
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  -- Actualizar el conteo/días si el colaborador acumula más incapacidades en el año.
  UPDATE compliance.instances i
     SET title = 'EMO post-incapacidad · ' || trim(e.first_name || ' ' || COALESCE(e.last_name, '')) || ' (' || incap.days || ' días)',
         description = 'El colaborador acumula ' || incap.days || ' días de incapacidad aprobada en ' || p_year ||
                       '. Programa la evaluación médica ocupacional de reincorporación antes del retorno laboral.',
         due_date = LEAST(incap.last_end + 1, make_date(p_year, 12, 31)),
         original_due_date = LEAST(incap.last_end + 1, make_date(p_year, 12, 31)),
         updated_at = now()
    FROM (
      SELECT er.employee_id,
             sum((er.end_date - er.start_date + 1))::int AS days,
             max(er.end_date) AS last_end
        FROM hr.employee_requests er
       WHERE er.tenant_id = p_tenant_id
         AND er.deleted_at IS NULL
         AND er.request_type = 'incapacidad'
         AND er.status = 'approved'
         AND er.start_date IS NOT NULL
         AND er.end_date IS NOT NULL
         AND EXTRACT(YEAR FROM er.end_date)::int = p_year
       GROUP BY er.employee_id
      HAVING sum((er.end_date - er.start_date + 1)) >= 30
    ) incap
    JOIN hr.employees e ON e.id = incap.employee_id
   WHERE i.tenant_id = p_tenant_id
     AND i.year = p_year
     AND i.source_type = 'post_incapacidad'
     AND i.source_key = 'post_incapacidad:' || incap.employee_id::text || ':' || p_year
     AND i.status IN ('pending', 'in_progress');

  -- -------------------------------------------------------------------------
  -- G. Registros de gestión SST pendientes con fecha de vencimiento
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_user_id, responsible_employee_id, responsible_name, status
  )
  SELECT
    p_tenant_id,
    'gestion_sst',
    '',
    p_year,
    r.site_id,
    'sst',
    initcap(replace(r.record_type, '_', ' ')),
    r.title,
    COALESCE(NULLIF(r.description, ''), 'Actividad pendiente registrada en gestión SST.'),
    'Resolución 0312 de 2019 y Decreto 1072 de 2015',
    CASE WHEN array_length(r.standard_codes, 1) > 0 THEN array_to_string(r.standard_codes, ', ') ELSE 'Registro de gestión SST' END,
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'management_record',
    'management_record:' || r.id::text,
    CASE r.record_type
      WHEN 'inspeccion' THEN '/app/sst/inspecciones'
      WHEN 'capacitacion' THEN '/app/sst/mejora?type=capacitacion'
      ELSE '/app/sst/mejora?type=' || r.record_type
    END,
    '["Revisa el registro de gestión SST relacionado.","Completa la actividad y adjunta la evidencia.","Actualiza el estado en gestión SST; el calendario se sincroniza."]'::jsonb,
    COALESCE(NULLIF(r.evidence_name, ''), 'Evidencia del registro de gestión SST.'),
    r.due_date,
    r.due_date,
    r.responsible_user_id,
    r.responsible_employee_id,
    COALESCE(
      NULLIF(trim(emp.first_name || ' ' || COALESCE(emp.last_name, '')), ''),
      m.full_name,
      'Coordinación SST'
    ),
    'pending'
  FROM sst.management_records r
  LEFT JOIN hr.employees emp ON emp.id = r.responsible_employee_id
  LEFT JOIN core.memberships m
    ON m.tenant_id = r.tenant_id AND m.user_id = r.responsible_user_id AND m.deleted_at IS NULL
  WHERE r.tenant_id = p_tenant_id
    AND r.deleted_at IS NULL
    AND r.record_type NOT IN ('atel', 'otro')
    AND r.status IN ('planned', 'in_progress')
    AND r.due_date IS NOT NULL
    AND EXTRACT(YEAR FROM r.due_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  UPDATE compliance.instances i
     SET due_date = r.due_date,
         original_due_date = r.due_date,
         title = r.title,
         updated_at = now()
    FROM sst.management_records r
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'management_record'
     AND i.source_key = 'management_record:' || r.id::text
     AND i.status IN ('pending', 'in_progress')
     AND i.due_date = i.original_due_date
     AND r.deleted_at IS NULL
     AND r.due_date IS NOT NULL
     AND r.due_date <> i.due_date;

  WITH src AS (
    SELECT 'management_record:' || r.id::text AS source_key,
           r.status,
           r.updated_at
      FROM sst.management_records r
     WHERE r.tenant_id = p_tenant_id
       AND r.deleted_at IS NULL
       AND r.status IN ('completed', 'verified', 'cancelled')
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = CASE WHEN s.status = 'cancelled' THEN 'not_applicable' ELSE 'done' END,
           justification = CASE WHEN s.status = 'cancelled'
                                THEN 'El registro de gestión fue cancelado en su módulo de origen.'
                                ELSE NULL END,
           completed_at = CASE WHEN s.status = 'cancelled' THEN NULL ELSE s.updated_at END,
           completed_by = NULL,
           updated_at = now()
      FROM src s
     WHERE i.tenant_id = p_tenant_id
       AND i.source_type = 'management_record'
       AND i.source_key = s.source_key
       AND i.status IN ('pending', 'in_progress')
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: el registro de gestión SST cambió de estado.',
         '{"source":"management_record"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- H. Inspecciones abiertas de comités (seguimiento)
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'inspeccion_comite',
    '',
    p_year,
    'sst',
    'Inspecciones',
    'Seguimiento de inspección · ' || ci.scope,
    COALESCE(NULLIF(ci.findings, ''), 'Hallazgos de la inspección del comité.') ||
      COALESCE(' Recomendaciones: ' || NULLIF(ci.recommendations, ''), ''),
    'Decreto 1072 de 2015 y Resolución 0312 de 2019',
    'Inspecciones y seguimiento de hallazgos',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'committee_inspection',
    'committee_inspection:' || ci.id::text,
    '/app/sst/personas/comites',
    '["Revisa los hallazgos y recomendaciones de la inspección.","Ejecuta las acciones correctivas con responsables y fechas.","Adjunta la evidencia de cierre."]'::jsonb,
    'Evidencia de cierre de hallazgos de la inspección.',
    COALESCE(ci.follow_up_date, (ci.inspection_date + 15)::date),
    COALESCE(ci.follow_up_date, (ci.inspection_date + 15)::date),
    'Coordinación SST',
    'pending'
  FROM sst.committee_inspections ci
  WHERE ci.tenant_id = p_tenant_id
    AND ci.deleted_at IS NULL
    AND ci.status = 'open'
    AND EXTRACT(YEAR FROM COALESCE(ci.follow_up_date, (ci.inspection_date + 15)::date))::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  WITH src AS (
    SELECT 'committee_inspection:' || ci.id::text AS source_key, ci.updated_at
      FROM sst.committee_inspections ci
     WHERE ci.tenant_id = p_tenant_id
       AND ci.deleted_at IS NULL
       AND ci.status = 'closed'
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = 'done', completed_at = s.updated_at, completed_by = NULL,
           justification = NULL, updated_at = now()
      FROM src s
     WHERE i.tenant_id = p_tenant_id
       AND i.source_type = 'committee_inspection'
       AND i.source_key = s.source_key
       AND i.status IN ('pending', 'in_progress')
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: inspección del comité cerrada.',
         '{"source":"committee_inspection"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- I. Simulacros programados
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'simulacro_emergencia',
    '',
    p_year,
    d.site_id,
    'sst',
    'Emergencias',
    'Simulacro programado · ' || d.title,
    COALESCE(NULLIF(d.scenario, ''), 'Simulacro de emergencias programado.'),
    'Decreto 1072 de 2015 y Resolución 0312 de 2019',
    'Plan de emergencias y simulacros',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'emergency_drill',
    'emergency_drill:' || d.id::text,
    '/app/sst/emergencias',
    '["Confirma escenario, participantes, brigada y recursos.","Ejecuta el simulacro y registra tiempos y hallazgos.","Adjunta la evaluación y define acciones de mejora."]'::jsonb,
    'Acta, evaluación y evidencia del simulacro.',
    d.scheduled_date,
    d.scheduled_date,
    'Coordinación SST / Brigada',
    'pending'
  FROM sst.emergency_drills d
  WHERE d.tenant_id = p_tenant_id
    AND d.deleted_at IS NULL
    AND d.status = 'planned'
    AND d.scheduled_date IS NOT NULL
    AND EXTRACT(YEAR FROM d.scheduled_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  WITH src AS (
    SELECT 'emergency_drill:' || d.id::text AS source_key, COALESCE(d.executed_at, d.updated_at) AS completed_at
      FROM sst.emergency_drills d
     WHERE d.tenant_id = p_tenant_id
       AND d.deleted_at IS NULL
       AND d.status = 'executed'
  ),
  upd AS (
    UPDATE compliance.instances i
       SET status = 'done', completed_at = s.completed_at, completed_by = NULL,
           justification = NULL, updated_at = now()
      FROM src s
     WHERE i.tenant_id = p_tenant_id
       AND i.source_type = 'emergency_drill'
       AND i.source_key = s.source_key
       AND i.status IN ('pending', 'in_progress')
     RETURNING i.id
  )
  INSERT INTO compliance.activities (tenant_id, instance_id, kind, body, metadata)
  SELECT p_tenant_id, id, 'status',
         'Sincronizado automáticamente: simulacro ejecutado.',
         '{"source":"emergency_drill"}'::jsonb
    FROM upd;

  -- -------------------------------------------------------------------------
  -- J. Inspecciones de EPP especial con próxima fecha
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'epp_inspeccion',
    '',
    p_year,
    si.site_id,
    'sst',
    'EPP e inspecciones',
    'Inspección de EPP especial · ' || ec.name || ' (' || si.serial_number || ')',
    'Inspección programada del EPP especial. Verifica estado, funcionamiento, laboratorio o certificado vigente y registra la próxima fecha.',
    'Resolución 0312 de 2019', 'Estándar 4.2.6 · inspección de EPP',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'epp_inspection',
    'epp_inspection:' || si.id::text || ':' || to_char(si.next_inspection_at, 'YYYYMMDD'),
    '/app/sst/operacion/epp',
    '["Revisa el EPP especial y su certificado o laboratorio.","Realiza la inspección y registra resultado y próxima fecha.","Adjunta el soporte y actualiza el estado del EPP."]'::jsonb,
    'Registro de inspección del EPP especial y certificado vigente.',
    si.next_inspection_at,
    si.next_inspection_at,
    'SST / EPP',
    'pending'
  FROM sst.epp_special_items si
  JOIN sst.epp_catalog ec ON ec.id = si.epp_id
  WHERE si.tenant_id = p_tenant_id
    AND si.state <> 'retirado'
    AND si.next_inspection_at IS NOT NULL
    AND EXTRACT(YEAR FROM si.next_inspection_at)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'epp_inspection'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1
         FROM sst.epp_special_items si
        WHERE si.tenant_id = p_tenant_id
          AND si.state <> 'retirado'
          AND si.next_inspection_at IS NOT NULL
          AND 'epp_inspection:' || si.id::text || ':' || to_char(si.next_inspection_at, 'YYYYMMDD') = i.source_key
     );

  -- -------------------------------------------------------------------------
  -- K. Inspección / mantenimiento de equipos con próxima fecha
  -- -------------------------------------------------------------------------
  INSERT INTO compliance.instances (
    tenant_id, template_code, period_key, year, site_id, area, category, title,
    description, legal_norm, legal_article, legal_url, source_type, source_key,
    action_path, steps, evidence_hint, due_date, original_due_date,
    responsible_name, status
  )
  SELECT
    p_tenant_id,
    'equipo_mantenimiento',
    '',
    p_year,
    eq.site_id,
    'sst',
    'Equipos e instalaciones',
    CASE ee.kind
      WHEN 'maintenance' THEN 'Mantenimiento programado · ' || eq.name
      ELSE 'Inspección programada de equipo · ' || eq.name
    END,
    COALESCE(NULLIF(ee.actions, ''), NULLIF(ee.findings, ''), 'Actividad programada de inspección o mantenimiento del equipo.'),
    'Resolución 0312 de 2019', 'Estándar 4.2.5 · mantenimiento de equipos e instalaciones',
    'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    'equipment_maintenance',
    'equipment:' || ee.equipment_id::text || ':' || ee.kind || ':' || to_char(ee.next_date, 'YYYYMMDD'),
    '/app/sst/inspecciones',
    '["Revisa el historial y el plan de mantenimiento del equipo.","Ejecuta la inspección o el mantenimiento y registra hallazgos.","Adjunta la evidencia y programa la próxima fecha."]'::jsonb,
    'Registro de inspección o mantenimiento con evidencia.',
    ee.next_date,
    ee.next_date,
    'SST / Mantenimiento',
    'pending'
  FROM (
    SELECT DISTINCT ON (ee.equipment_id, ee.kind)
      ee.id, ee.tenant_id, ee.equipment_id, ee.kind, ee.next_date, ee.actions, ee.findings
    FROM sst.equipment_events ee
    JOIN sst.equipment eq ON eq.id = ee.equipment_id
    WHERE ee.tenant_id = p_tenant_id
      AND ee.deleted_at IS NULL
      AND ee.kind IN ('inspection', 'maintenance')
      AND ee.next_date IS NOT NULL
      AND eq.deleted_at IS NULL
      AND eq.status <> 'retired'
    ORDER BY ee.equipment_id, ee.kind, ee.event_date DESC, ee.created_at DESC
  ) ee
  JOIN sst.equipment eq ON eq.id = ee.equipment_id
  WHERE EXTRACT(YEAR FROM ee.next_date)::int = p_year
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  v_count := v_count + v_added;

  DELETE FROM compliance.instances i
   WHERE i.tenant_id = p_tenant_id
     AND i.source_type = 'equipment_maintenance'
     AND i.status IN ('pending', 'in_progress')
     AND NOT EXISTS (
       SELECT 1
         FROM (
           SELECT DISTINCT ON (ee.equipment_id, ee.kind)
             'equipment:' || ee.equipment_id::text || ':' || ee.kind || ':' || to_char(ee.next_date, 'YYYYMMDD') AS source_key
           FROM sst.equipment_events ee
           JOIN sst.equipment eq ON eq.id = ee.equipment_id
           WHERE ee.tenant_id = p_tenant_id
             AND ee.deleted_at IS NULL
             AND ee.kind IN ('inspection', 'maintenance')
             AND ee.next_date IS NOT NULL
             AND eq.deleted_at IS NULL
             AND eq.status <> 'retired'
           ORDER BY ee.equipment_id, ee.kind, ee.event_date DESC, ee.created_at DESC
         ) current_sources
        WHERE current_sources.source_key = i.source_key
     );

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION app.compliance_sync_sgsst_sources(uuid, integer) TO app_backend;

COMMIT;
