import type { PoolClient } from 'pg';

export type AutoStatus =
  | 'compliant'
  | 'partial'
  | 'non_compliant'
  | 'not_applicable';

export interface AutoResult {
  status: AutoStatus;
  summary: string;
  metrics: Record<string, number>;
}

interface AutoStatsRow {
  emp_total: number;
  emp_demographics: number;
  emp_profiles: number;
  arl_covered: number;
  emo_covered: number;
  restriction_total: number;
  restriction_covered: number;
  area_total: number;
  area_covered: number;
  hygiene_enabled: number;
  hygiene_covered: number;
  copasst_conformed: number;
  convivencia_conformed: number;
  copasst_period_end: string | null;
  convivencia_period_end: string | null;
  responsibility_sst: number;
  responsibility_manager: number;
  responsibility_all_workers: number;
  responsibility_standard: number;
  evidence_1_1_1: number;
  evidence_1_1_2: number;
  evidence_2_1_1: number;
  evidence_3_1_5: number;
  high_risk_active: number;
  high_risk_with_measurements: number;
  high_risk_with_pension: number;
  high_risk_radiation: number;
  high_risk_with_dosimetry: number;
}

function pct(covered: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((covered / total) * 100).toFixed(2));
}

/**
 * Calcula en una sola consulta toda la evidencia automática disponible con
 * los módulos actuales: colaboradores, afiliaciones, EMO, reubicaciones,
 * caracterización de áreas e higiene.
 *
 * Se mantiene en una sola ida a la base para que la autoevaluación no haga
 * decenas de round trips contra Supabase.
 */
export async function loadAutoEvidence(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<Map<string, AutoResult>> {
  const stats = await client.query<AutoStatsRow>(
    `WITH active AS (
       SELECT DISTINCT
              e.id, e.birth_date, e.gender, e.hire_date, e.job_profile_id
         FROM hr.employees e
         JOIN hr.contracts c
           ON c.employee_id = e.id AND c.tenant_id = e.tenant_id
        WHERE e.tenant_id = $1
          AND e.deleted_at IS NULL
          AND e.employment_status NOT IN ('terminated', 'inactive')
          AND c.deleted_at IS NULL
          AND c.status = 'active'
          AND c.start_date <= current_date
          AND (c.end_date IS NULL OR c.end_date >= current_date)
     ),
     restrictions AS (
       SELECT r.id, r.employee_id, r.start_date
         FROM sst.occupational_recommendations r
         JOIN hr.employees e
           ON e.id = r.employee_id AND e.deleted_at IS NULL
         JOIN hr.contracts c
           ON c.employee_id = e.id AND c.tenant_id = e.tenant_id
        WHERE r.tenant_id = $1
          AND r.kind = 'restriction'
          AND r.status = 'active'
          AND r.deleted_at IS NULL
          AND (r.end_date IS NULL OR r.end_date >= current_date)
          AND e.employment_status NOT IN ('terminated', 'inactive')
          AND c.deleted_at IS NULL
          AND c.status = 'active'
          AND c.start_date <= current_date
          AND (c.end_date IS NULL OR c.end_date >= current_date)
     ),
     areas AS (
       SELECT a.id
         FROM core.areas a
        WHERE a.tenant_id = $1
          AND a.deleted_at IS NULL
          AND a.status = 'active'
     ),
     enabled AS (
       SELECT factor_code
         FROM sst.hygiene_factor_settings
        WHERE tenant_id = $1
          AND is_enabled
          AND factor_code <> 'radiation'
     ),
     fallback AS (
       SELECT unnest(ARRAY['illumination', 'noise', 'temperature']) AS factor_code
        WHERE NOT EXISTS (SELECT 1 FROM enabled)
     ),
     target AS (
       SELECT factor_code FROM enabled
       UNION
       SELECT factor_code FROM fallback
     ),
     measured AS (
       SELECT DISTINCT factor::text AS factor_code
         FROM sst.environmental_measurements
        WHERE tenant_id = $1
          AND deleted_at IS NULL
          AND measured_at >= make_date($2, 1, 1)
          AND measured_at < make_date($2 + 1, 1, 1)
     )
     SELECT
       (SELECT count(*) FROM active)::int AS emp_total,
       (
         SELECT count(*)
           FROM active
          WHERE birth_date IS NOT NULL
            AND gender IS NOT NULL
            AND hire_date IS NOT NULL
       )::int AS emp_demographics,
       (
         SELECT count(*)
           FROM active
          WHERE job_profile_id IS NOT NULL
       )::int AS emp_profiles,
       (
         SELECT count(*)
           FROM active
          WHERE EXISTS (
            SELECT 1
              FROM hr.social_security_affiliations a
             WHERE a.tenant_id = $1
               AND a.employee_id = active.id
               AND a.entity_type = 'eps'
               AND a.status = 'active'
               AND a.deleted_at IS NULL
          )
            AND EXISTS (
              SELECT 1
                FROM hr.social_security_affiliations a
               WHERE a.tenant_id = $1
                 AND a.employee_id = active.id
                 AND a.entity_type = 'arl'
                 AND a.status = 'active'
                 AND a.deleted_at IS NULL
            )
            AND EXISTS (
              SELECT 1
                FROM hr.social_security_affiliations a
               WHERE a.tenant_id = $1
                 AND a.employee_id = active.id
                 AND a.entity_type = 'pension'
                 AND a.status = 'active'
                 AND a.deleted_at IS NULL
            )
       )::int AS arl_covered,
       (
         SELECT count(*)
           FROM active
          WHERE EXISTS (
            SELECT 1
              FROM sst.occupational_exams x
             WHERE x.tenant_id = $1
               AND x.employee_id = active.id
               AND x.deleted_at IS NULL
               AND x.status = 'finished'
               AND x.concept IN ('apto', 'apto_con_restricciones')
               AND (x.next_exam_date IS NULL OR x.next_exam_date >= current_date)
          )
       )::int AS emo_covered,
       (SELECT count(*) FROM restrictions)::int AS restriction_total,
       (
         SELECT count(*)
           FROM restrictions r
          WHERE EXISTS (
            SELECT 1
              FROM hr.job_relocations jr
             WHERE jr.tenant_id = $1
               AND jr.employee_id = r.employee_id
               AND jr.status = 'applied'
               AND jr.deleted_at IS NULL
               AND (r.start_date IS NULL OR jr.effective_date >= r.start_date)
          )
       )::int AS restriction_covered,
       (SELECT count(*) FROM areas)::int AS area_total,
       (
         SELECT count(*)
           FROM areas a
          WHERE EXISTS (
            SELECT 1
              FROM sst.area_characterizations ac
             WHERE ac.tenant_id = $1
               AND ac.area_id = a.id
               AND ac.deleted_at IS NULL
               AND ac.hazards IS NOT NULL
               AND length(trim(ac.hazards)) > 0
          )
       )::int AS area_covered,
       (SELECT count(*) FROM target)::int AS hygiene_enabled,
       (
         SELECT count(*)
           FROM target t
          WHERE EXISTS (
            SELECT 1 FROM measured m WHERE m.factor_code = t.factor_code
          )
       )::int AS hygiene_covered,
       (
         SELECT count(*)
           FROM sst.committees c
          WHERE c.tenant_id = $1
            AND c.type = 'copasst'
            AND c.status = 'conformed'
            AND c.deleted_at IS NULL
            AND c.period_start <= make_date($2, 12, 31)
            AND c.period_end >= make_date($2, 1, 1)
            AND EXISTS (
              SELECT 1 FROM sst.committee_acts a
               WHERE a.committee_id = c.id
                 AND a.act_type = 'conformacion'
            )
       )::int AS copasst_conformed,
       (
         SELECT count(*)
           FROM sst.committees c
          WHERE c.tenant_id = $1
            AND c.type = 'convivencia'
            AND c.status = 'conformed'
            AND c.deleted_at IS NULL
            AND c.period_start <= make_date($2, 12, 31)
            AND c.period_end >= make_date($2, 1, 1)
            AND EXISTS (
              SELECT 1 FROM sst.committee_acts a
               WHERE a.committee_id = c.id
                 AND a.act_type = 'conformacion'
            )
       )::int AS convivencia_conformed,
        (
          SELECT to_char(max(c.period_end), 'YYYY-MM-DD')
            FROM sst.committees c
           WHERE c.tenant_id = $1
             AND c.type = 'copasst'
             AND c.status = 'conformed'
             AND c.deleted_at IS NULL
             AND c.period_start <= make_date($2, 12, 31)
             AND c.period_end >= make_date($2, 1, 1)
        ) AS copasst_period_end,
        (
          SELECT to_char(max(c.period_end), 'YYYY-MM-DD')
            FROM sst.committees c
           WHERE c.tenant_id = $1
             AND c.type = 'convivencia'
             AND c.status = 'conformed'
             AND c.deleted_at IS NULL
             AND c.period_start <= make_date($2, 12, 31)
             AND c.period_end >= make_date($2, 1, 1)
        ) AS convivencia_period_end,
        (
          SELECT count(*) FROM sst.responsibility_assignments r
           WHERE r.tenant_id = $1 AND r.status = 'active' AND r.deleted_at IS NULL
             AND r.audience = 'sst_responsible'
        )::int AS responsibility_sst,
        (
          SELECT count(*) FROM sst.responsibility_assignments r
           WHERE r.tenant_id = $1 AND r.status = 'active' AND r.deleted_at IS NULL
             AND r.audience = 'manager'
        )::int AS responsibility_manager,
        (
          SELECT count(*) FROM sst.responsibility_assignments r
           WHERE r.tenant_id = $1 AND r.status = 'active' AND r.deleted_at IS NULL
             AND r.audience = 'all_workers'
        )::int AS responsibility_all_workers,
        (
          SELECT count(*) FROM sst.responsibility_assignments r
           WHERE r.tenant_id = $1 AND r.status = 'active' AND r.deleted_at IS NULL
             AND r.audience = 'standard'
        )::int AS responsibility_standard,
        (
          SELECT count(*)
            FROM sst.responsibility_assignments r
            JOIN sst.sst_responsibles sr
              ON sr.id = r.id AND sr.tenant_id = r.tenant_id
           WHERE r.tenant_id = $1 AND r.audience = 'sst_responsible'
             AND r.status = 'active' AND r.deleted_at IS NULL
             AND r.evidence_path IS NOT NULL AND r.evidence_path <> ''
             AND sr.license_number IS NOT NULL AND sr.license_number <> ''
             AND sr.license_file_path IS NOT NULL AND sr.license_file_path <> ''
             AND sr.license_expires_at >= current_date
             AND sr.course_file_path IS NOT NULL AND sr.course_file_path <> ''
             AND sr.course_expires_at >= current_date
        )::int AS evidence_1_1_1,
        (
          SELECT count(*) FROM sst.standard_evidence e
           WHERE e.tenant_id = $1 AND e.standard_code = '1.1.2' AND e.deleted_at IS NULL
             AND COALESCE(e.year, EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int) = $2
             AND (e.expires_at IS NULL OR e.expires_at >= (now() AT TIME ZONE 'America/Bogota')::date)
        )::int AS evidence_1_1_2,
        (
          SELECT count(*) FROM sst.standard_evidence e
           WHERE e.tenant_id = $1 AND e.standard_code = '2.1.1' AND e.deleted_at IS NULL
             AND COALESCE(e.year, EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int) = $2
             AND (e.expires_at IS NULL OR e.expires_at >= (now() AT TIME ZONE 'America/Bogota')::date)
        )::int AS evidence_2_1_1,
        (
          SELECT count(*) FROM sst.standard_evidence e
           WHERE e.tenant_id = $1 AND e.standard_code = '3.1.5' AND e.deleted_at IS NULL
             AND COALESCE(e.year, EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int) = $2
             AND (e.expires_at IS NULL OR e.expires_at >= (now() AT TIME ZONE 'America/Bogota')::date)
        )::int AS evidence_3_1_5,
        (
          SELECT count(*) FROM sst.high_risk_workers w
           WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
             AND w.status = 'active' AND w.end_date IS NULL
        )::int AS high_risk_active,
        (
          SELECT count(*) FROM sst.high_risk_workers w
           WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
             AND w.status = 'active' AND w.end_date IS NULL
             AND EXISTS (
               SELECT 1 FROM sst.special_measurements m
                WHERE m.worker_id = w.id AND m.deleted_at IS NULL
             )
        )::int AS high_risk_with_measurements,
        (
          SELECT count(*) FROM sst.high_risk_workers w
           WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
             AND w.status = 'active' AND w.end_date IS NULL
             AND w.pension_scheme IN ('Pensión especial', 'Régimen general')
        )::int AS high_risk_with_pension,
        (
          SELECT count(*) FROM sst.high_risk_workers w
           WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
             AND w.status = 'active' AND w.end_date IS NULL
             AND w.critical_activity_code = 'IONIZING_RADIATION'
        )::int AS high_risk_radiation,
        (
          SELECT count(*) FROM sst.high_risk_workers w
           WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
             AND w.status = 'active' AND w.end_date IS NULL
             AND w.critical_activity_code = 'IONIZING_RADIATION'
             AND EXISTS (
               SELECT 1 FROM sst.dosimetry_records d
                WHERE d.tenant_id = $1 AND d.employee_id = w.employee_id
                  AND d.year = $2 AND d.deleted_at IS NULL
             )
        )::int AS high_risk_with_dosimetry`,
    [tenantId, year],
  );

  const row = stats.rows[0] ?? {
    emp_total: 0,
    emp_demographics: 0,
    emp_profiles: 0,
    arl_covered: 0,
    emo_covered: 0,
    restriction_total: 0,
    restriction_covered: 0,
    area_total: 0,
    area_covered: 0,
    hygiene_enabled: 0,
    hygiene_covered: 0,
    copasst_conformed: 0,
    convivencia_conformed: 0,
    copasst_period_end: null,
    convivencia_period_end: null,
    responsibility_sst: 0,
    responsibility_manager: 0,
    responsibility_all_workers: 0,
    responsibility_standard: 0,
    evidence_1_1_1: 0,
    evidence_1_1_2: 0,
    evidence_2_1_1: 0,
    evidence_3_1_5: 0,
    high_risk_active: 0,
    high_risk_with_measurements: 0,
    high_risk_with_pension: 0,
    high_risk_radiation: 0,
    high_risk_with_dosimetry: 0,
  };

  const results = new Map<string, AutoResult>();

  // Filtrar una vez por empresa y vigencia. DISTINCT se aplica por registro:
  // un código repetido dentro del mismo soporte solo cuenta una vez.
  const management = await client.query<{
    code: string;
    total: number;
    completed: number;
    evidenced: number;
  }>(
    `WITH eligible AS MATERIALIZED (
       SELECT r.standard_codes,
              r.status IN ('completed', 'verified') AS done,
              NULLIF(btrim(r.evidence_path), '') IS NOT NULL AS has_file
         FROM sst.management_records r
        WHERE r.tenant_id = $1
          AND r.deleted_at IS NULL
          AND r.status <> 'cancelled'
          AND COALESCE(
                CASE WHEN (r.metadata->>'year') ~ '^[0-9]{4}$' THEN (r.metadata->>'year')::int END,
                EXTRACT(YEAR FROM COALESCE(r.due_date, r.start_date, (r.created_at AT TIME ZONE 'America/Bogota')::date))::int
              ) = $2
     ), totals AS (
       SELECT codes.code,
              count(*)::int AS total,
              count(*) FILTER (WHERE e.done)::int AS completed,
              count(*) FILTER (WHERE e.done AND e.has_file)::int AS evidenced
         FROM eligible e
         CROSS JOIN LATERAL (
           SELECT DISTINCT unnest(e.standard_codes) AS code
         ) codes
        GROUP BY codes.code
     )
     SELECT sc.code,
            coalesce(t.total, 0) AS total,
            coalesce(t.completed, 0) AS completed,
            coalesce(t.evidenced, 0) AS evidenced
       FROM sst.standards_catalog sc
       LEFT JOIN totals t ON t.code = sc.code
      WHERE sc.deleted_at IS NULL
        AND sc.auto_rule LIKE 'management_record:%'
      ORDER BY sc.code`,
    [tenantId, year],
  );

  for (const item of management.rows) {
    results.set(`management_record:${item.code}`, {
      status:
        item.evidenced > 0
          ? 'compliant'
          : item.total > 0
            ? 'partial'
            : 'non_compliant',
      summary:
        item.total === 0
          ? 'Sin registros en Planes y mejora para este estándar. Crea el plan, programa o soporte correspondiente.'
          : item.evidenced > 0
            ? `${item.completed} registro(s) completado(s) en Planes y mejora y ${item.evidenced} con soporte registrado.`
            : `${item.total} registro(s) en Planes y mejora. Falta completar el registro o adjuntar el soporte.`,
      metrics: {
        total: item.total,
        completed: item.completed,
        evidenced: item.evidenced,
      },
    });
  }

  const risk = await client.query<{
    active_risks: number;
    total_risks: number;
    controls: number;
    undated_controls: number;
    covered_risks: number;
  }>(
    `WITH yearly AS (
       SELECT id, status FROM sst.risk_assessments
        WHERE tenant_id = $1 AND deleted_at IS NULL
          AND evaluation_date >= make_date($2,1,1) AND evaluation_date < make_date($2+1,1,1)
     ), active_risks AS (
       SELECT id FROM yearly WHERE status IN ('activo','revisado')
     ), controls AS (
       SELECT c.risk_assessment_id, c.status, c.verified_at
         FROM sst.risk_controls c JOIN active_risks r ON r.id = c.risk_assessment_id
        WHERE c.tenant_id = $1 AND c.status IN ('en_ejecucion','verificado','cerrado')
          AND c.created_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
     )
     SELECT (SELECT count(*) FROM active_risks)::int AS active_risks,
            (SELECT count(*) FROM yearly)::int AS total_risks,
            (SELECT count(*) FROM controls)::int AS controls,
            (SELECT count(*) FROM controls
              WHERE status IN ('verificado','cerrado') AND verified_at IS NULL)::int AS undated_controls,
            (SELECT count(DISTINCT risk_assessment_id) FROM controls
              WHERE status IN ('verificado','cerrado')
                AND verified_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
                AND verified_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota'))::int AS covered_risks`,
    [tenantId, year],
  );
  const riskRow = risk.rows[0] ?? {
    active_risks: 0,
    total_risks: 0,
    controls: 0,
    undated_controls: 0,
    covered_risks: 0,
  };

  results.set('risk_methodology', {
    status:
      riskRow.active_risks > 0
        ? 'compliant'
        : riskRow.total_risks > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      riskRow.active_risks > 0
        ? `${riskRow.active_risks} peligro(s) con valoración activa o revisada en ${year}.`
        : riskRow.total_risks > 0
          ? 'Hay borradores de valoración, pero ningún peligro activo o revisado.'
          : 'No hay peligros valorados. Crea la matriz GTC 45.',
    metrics: {
      active_risks: riskRow.active_risks,
      total_risks: riskRow.total_risks,
    },
  });

  const undated = riskRow.undated_controls ?? 0;
  const note = undated > 0
    ? ` Hay ${undated} control(es) verificados o cerrados sin fecha de verificación. No acreditan cobertura automática.`
    : '';
  results.set('risk_controls', {
    status:
      riskRow.active_risks > 0 && riskRow.covered_risks >= riskRow.active_risks
        ? 'compliant'
        : riskRow.controls > 0
          ? 'partial'
          : 'non_compliant',
    summary: (
      riskRow.active_risks === 0
        ? 'No hay peligros activos para implementar controles.'
        : riskRow.covered_risks >= riskRow.active_risks
          ? `Los ${riskRow.active_risks} peligros activos tienen al menos un control con verificación fechada en ${year}.`
          : `${riskRow.covered_risks} de ${riskRow.active_risks} peligros activos tienen controles verificados en ${year}.`
    ) + note,
    metrics: {
      active_risks: riskRow.active_risks,
      controls: riskRow.controls,
      covered_risks: riskRow.covered_risks,
      undated_controls: undated,
    },
  });

  const epp = await client.query<{ total: number; completed: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (
              WHERE status = 'completada' AND checklist_completed
            )::int AS completed
       FROM sst.epp_deliveries
      WHERE tenant_id = $1
        AND delivered_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
        AND delivered_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')`,
    [tenantId, year],
  );
  const eppRow = epp.rows[0] ?? { total: 0, completed: 0 };
  results.set('epp_delivery', {
    status:
      eppRow.completed > 0
        ? 'compliant'
        : eppRow.total > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      eppRow.completed > 0
        ? `${eppRow.completed} entrega(s) de EPP completadas con lista de comprobación diligenciada.`
        : eppRow.total > 0
          ? 'Hay entregas de EPP sin completar el checklist o la verificación.'
          : 'No hay entregas de EPP registradas.',
    metrics: { deliveries: eppRow.total, completed: eppRow.completed },
  });

  const emo = await client.query<{
    exams_year: number;
    active_recommendations: number;
  }>(
    `SELECT
       (
         SELECT count(*) FROM sst.occupational_exams
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND status = 'finished'
            AND performed_date >= make_date($2, 1, 1)
            AND performed_date < make_date($2 + 1, 1, 1)
       )::int AS exams_year,
       (
         SELECT count(*) FROM sst.occupational_recommendations
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND status = 'active'
       )::int AS active_recommendations`,
    [tenantId, year],
  );
  const emoRow = emo.rows[0] ?? {
    exams_year: 0,
    active_recommendations: 0,
  };
  results.set('emo_activities', {
    status:
      emoRow.exams_year > 0 && emoRow.active_recommendations > 0
        ? 'compliant'
        : emoRow.exams_year > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      emoRow.exams_year > 0
        ? `${emoRow.exams_year} examen(es) ocupacional(es) realizado(s) en el año y ${emoRow.active_recommendations} recomendación(es) activa(s).`
        : 'No hay exámenes ocupacionales realizados en el año. Regístralos en SST → EMO.',
    metrics: {
      exams_year: emoRow.exams_year,
      active_recommendations: emoRow.active_recommendations,
    },
  });

  const demographicPct = pct(row.emp_demographics, row.emp_total);
  results.set('employee_demographics', {
    status:
      row.emp_total === 0
        ? 'not_applicable'
        : demographicPct >= 50
          ? 'partial'
          : 'non_compliant',
    summary:
      row.emp_total === 0
        ? 'Sin colaboradores activos para caracterizar.'
        : `${row.emp_demographics} de ${row.emp_total} colaboradores con datos sociodemográficos completos. Falta consolidar el diagnóstico de condiciones de salud.`,
    metrics: {
      total: row.emp_total,
      covered: row.emp_demographics,
      coverage_pct: demographicPct,
    },
  });

  const profilePct = pct(row.emp_profiles, row.emp_total);
  results.set('job_profile_coverage', {
    status:
      row.emp_total === 0
        ? 'not_applicable'
        : profilePct >= 50
          ? 'partial'
          : 'non_compliant',
    summary:
      row.emp_total === 0
        ? 'Sin colaboradores activos para asociar perfiles de cargo.'
        : `${row.emp_profiles} de ${row.emp_total} colaboradores con perfil de cargo. Falta evidencia de remisión al médico evaluador.`,
    metrics: {
      total: row.emp_total,
      covered: row.emp_profiles,
      coverage_pct: profilePct,
    },
  });

  results.set('arl_affiliation', {
    status:
      row.emp_total === 0
        ? 'compliant'
        : row.arl_covered === row.emp_total
          ? 'compliant'
          : row.arl_covered > 0
            ? 'partial'
            : 'non_compliant',
    summary:
      row.emp_total === 0
        ? 'Sin colaboradores activos con contrato vigente.'
        : `${row.arl_covered} de ${row.emp_total} colaboradores con EPS, ARL y pensión activas.`,
    metrics: { total: row.emp_total, covered: row.arl_covered },
  });

  results.set('emo_current', {
    status:
      row.emp_total === 0
        ? 'compliant'
        : row.emo_covered === row.emp_total
          ? 'compliant'
          : row.emo_covered > 0
            ? 'partial'
            : 'non_compliant',
    summary:
      row.emp_total === 0
        ? 'Sin colaboradores activos con contrato vigente.'
        : `${row.emo_covered} de ${row.emp_total} colaboradores con EMO vigente y concepto apto.`,
    metrics: { total: row.emp_total, covered: row.emo_covered },
  });

  results.set('emo_restrictions', {
    status:
      row.restriction_total === 0
        ? 'compliant'
        : row.restriction_covered > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      row.restriction_total === 0
        ? 'Sin restricciones médico-laborales activas.'
        : `${row.restriction_covered} de ${row.restriction_total} restricciones activas con reubicación aplicada. Revisa también ajustes del puesto y readaptación.`,
    metrics: {
      total: row.restriction_total,
      covered: row.restriction_covered,
    },
  });

  results.set('area_hazards', {
    status:
      row.area_total === 0
        ? 'not_applicable'
        : row.area_covered > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      row.area_total === 0
        ? 'Sin áreas activas para caracterizar.'
        : `${row.area_covered} de ${row.area_total} áreas con peligros caracterizados. Falta consolidar la matriz y la participación de todos los niveles.`,
    metrics: { total: row.area_total, covered: row.area_covered },
  });

  results.set('hygiene_measurements', {
    status:
      row.hygiene_enabled === 0
        ? 'not_applicable'
        : row.hygiene_covered === row.hygiene_enabled
          ? 'compliant'
          : row.hygiene_covered > 0
            ? 'partial'
            : 'non_compliant',
    summary:
      row.hygiene_enabled === 0
        ? 'La empresa no tiene factores de higiene habilitados.'
        : `${row.hygiene_covered} de ${row.hygiene_enabled} factores habilitados con medición en el año evaluado.`,
    metrics: {
      total: row.hygiene_enabled,
      covered: row.hygiene_covered,
    },
  });

  results.set('committee_copasst', {
    status: row.copasst_conformed > 0 ? 'compliant' : 'non_compliant',
    summary:
      row.copasst_conformed > 0
        ? `Acta de conformación del COPASST registrada y vigente hasta ${row.copasst_period_end ?? 'el periodo evaluado'}.`
        : 'No hay acta de conformación del COPASST para el periodo evaluado. Créala en SST → Comités y elecciones.',
    metrics: { conformed: row.copasst_conformed },
  });

  results.set('committee_convivencia', {
    status: row.convivencia_conformed > 0 ? 'compliant' : 'non_compliant',
    summary:
      row.convivencia_conformed > 0
        ? `Acta de conformación del Comité de Convivencia Laboral registrada y vigente hasta ${row.convivencia_period_end ?? 'el periodo evaluado'}.`
        : 'No hay acta de conformación del Comité de Convivencia Laboral para el periodo evaluado. Créala en SST → Comités y elecciones.',
    metrics: { conformed: row.convivencia_conformed },
  });

  results.set('responsibility_sst', {
    status:
      row.responsibility_sst === 0
        ? 'non_compliant'
        : row.evidence_1_1_1 > 0
          ? 'compliant'
          : 'partial',
    summary:
      row.responsibility_sst === 0
        ? 'No hay un responsable SST asignado. Regístralo en SST → Estándares y responsables.'
        : row.evidence_1_1_1 > 0
          ? 'Responsable SST asignado con acto de designación, licencia y curso de 50 horas vigentes.'
          : 'Responsable SST asignado. Faltan soportes vigentes del acto, la licencia o el curso de 50 horas.',
    metrics: {
      assignments: row.responsibility_sst,
      signed_evidence: row.evidence_1_1_1,
    },
  });

  const responsibilityAudiences = [
    row.responsibility_sst,
    row.responsibility_manager,
    row.responsibility_all_workers,
    row.responsibility_standard,
  ].filter((count) => count > 0).length;
  results.set('responsibility_matrix', {
    status:
      responsibilityAudiences >= 3 && row.evidence_1_1_2 > 0
        ? 'compliant'
        : responsibilityAudiences > 0
          ? 'partial'
          : 'non_compliant',
    summary:
      responsibilityAudiences === 0
        ? 'No hay responsabilidades SST asignadas. Define responsable SST, gerente y responsabilidades de todos los trabajadores.'
        : responsibilityAudiences >= 3 && row.evidence_1_1_2 > 0
          ? 'Responsabilidades asignadas por rol, gerente y trabajadores, con documento firmado.'
          : `Hay ${responsibilityAudiences} grupo(s) de responsabilidades definidos. Completa responsable SST, gerente, todos los trabajadores y carga el documento firmado.`,
    metrics: {
      groups: responsibilityAudiences,
      sst: row.responsibility_sst,
      manager: row.responsibility_manager,
      all_workers: row.responsibility_all_workers,
      standards: row.responsibility_standard,
      signed_evidence: row.evidence_1_1_2,
    },
  });

  const highRiskActive = row.high_risk_active ?? 0;
  const highRiskComplete =
    highRiskActive > 0 &&
    row.high_risk_with_measurements >= highRiskActive &&
    row.high_risk_with_pension > 0 &&
    row.high_risk_with_dosimetry >= row.high_risk_radiation;
  results.set('high_risk_workers', {
    status:
      highRiskActive === 0
        ? 'non_compliant'
        : highRiskComplete
          ? 'compliant'
          : 'partial',
    summary:
      highRiskActive === 0
        ? 'No hay trabajadores de alto riesgo registrados en el estándar 1.1.5.'
        : highRiskComplete
          ? `${highRiskActive} trabajador(es) de alto riesgo con mediciones, pensión y dosimetría vigente.`
          : `${highRiskActive} trabajador(es) de alto riesgo; ${row.high_risk_with_measurements} con mediciones, ${row.high_risk_with_pension} con pensión y ${row.high_risk_with_dosimetry}/${row.high_risk_radiation} con dosimetría del año.`,
    metrics: {
      active: highRiskActive,
      with_measurements: row.high_risk_with_measurements,
      with_pension: row.high_risk_with_pension,
      radiation: row.high_risk_radiation,
      with_dosimetry: row.high_risk_with_dosimetry,
    },
  });

  results.set('sst_policy', {
    status: row.evidence_2_1_1 > 0 ? 'compliant' : 'non_compliant',
    summary:
      row.evidence_2_1_1 > 0
        ? 'Política SST firmada y publicada cargada.'
        : 'Falta cargar la política SST firmada y fechada.',
    metrics: { signed_documents: row.evidence_2_1_1 },
  });

  results.set('clinical_history_custody', {
    status: row.evidence_3_1_5 > 0 ? 'compliant' : 'non_compliant',
    summary:
      row.evidence_3_1_5 > 0
        ? 'Documento firmado por la IPS para la custodia de historias clínicas cargado.'
        : 'Falta cargar el documento firmado por la IPS que custodia las historias clínicas ocupacionales.',
    metrics: { signed_documents: row.evidence_3_1_5 },
  });

  return results;
}
