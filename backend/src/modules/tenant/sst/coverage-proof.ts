// Corte para vigencias abiertas. No se anticipan coberturas de años futuros.
export const coverageDateSql = "least((now() AT TIME ZONE 'America/Bogota')::date, make_date($2,12,31))";

export const committeesSql = `
  SELECT count(*) FILTER (WHERE c.type='copasst')::int AS copasst_conformed,
         count(*) FILTER (WHERE c.type='convivencia')::int AS convivencia_conformed,
         max(c.period_end) FILTER (WHERE c.type='copasst')::text AS copasst_period_end,
         max(c.period_end) FILTER (WHERE c.type='convivencia')::text AS convivencia_period_end
    FROM sst.committees c
   WHERE c.tenant_id=$1 AND c.status='conformed' AND c.deleted_at IS NULL
     AND ${coverageDateSql} >= make_date($2,1,1)
     AND ${coverageDateSql} BETWEEN c.period_start AND c.period_end
     AND EXISTS (
       SELECT 1 FROM sst.committee_acts a
        WHERE a.committee_id=c.id AND a.tenant_id=c.tenant_id
          AND a.act_type='conformacion' AND a.act_date <= ${coverageDateSql}
     )`;

export const highRiskSql = `
  SELECT count(*)::int AS high_risk_active,
         count(*) FILTER (WHERE EXISTS (
           SELECT 1 FROM sst.special_measurements m
            WHERE m.worker_id=w.id AND m.tenant_id=w.tenant_id AND m.deleted_at IS NULL
              AND m.measurement_date BETWEEN w.start_date AND ${coverageDateSql}
              AND (m.next_date IS NULL OR m.next_date >= ${coverageDateSql})
         ))::int AS high_risk_with_measurements,
         count(*) FILTER (WHERE w.pension_scheme IN ('Pensión especial','Régimen general'))::int AS high_risk_with_pension,
         count(*) FILTER (WHERE w.critical_activity_code='IONIZING_RADIATION')::int AS high_risk_radiation,
         count(*) FILTER (WHERE w.critical_activity_code='IONIZING_RADIATION' AND EXISTS (
           SELECT 1 FROM sst.dosimetry_records d
            WHERE d.tenant_id=w.tenant_id AND d.employee_id=w.employee_id
              AND d.year=$2 AND d.deleted_at IS NULL
         ))::int AS high_risk_with_dosimetry
    FROM sst.high_risk_workers w
   WHERE w.tenant_id=$1 AND w.deleted_at IS NULL AND w.status='active'
     AND ${coverageDateSql} >= make_date($2,1,1)
     AND w.start_date <= ${coverageDateSql}
     AND (w.end_date IS NULL OR w.end_date >= ${coverageDateSql})`;

export const affiliationsSql = `
  SELECT count(*)::int FROM (
    SELECT a.employee_id
      FROM hr.social_security_affiliations a
      JOIN active ON active.id=a.employee_id
     WHERE a.tenant_id=$1 AND a.deleted_at IS NULL AND a.status='active'
       AND a.entity_type IN ('eps','arl','pension')
       AND ${coverageDateSql} >= make_date($2,1,1)
       AND a.start_date <= ${coverageDateSql}
       AND (a.end_date IS NULL OR a.end_date >= ${coverageDateSql})
     GROUP BY a.employee_id HAVING count(DISTINCT a.entity_type)=3
  ) covered`;
