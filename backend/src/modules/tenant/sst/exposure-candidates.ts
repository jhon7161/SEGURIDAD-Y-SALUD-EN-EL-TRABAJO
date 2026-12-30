// La valoración de la matriz y la clase ARL son datos independientes.
export const exposureCandidatesSql = `WITH high_risks AS (
           SELECT r.id AS assessment_id, r.evaluation_date, r.task, r.site_id, r.position_id, r.area_id, r.risk_level::text AS risk_level,
                  r.risk_score, h.name AS hazard_name, h.factor::text AS factor,
                  CASE
                    WHEN h.factor = 'biologico' THEN 'BIOLOGICAL'
                    WHEN h.factor = 'psicosocial' THEN 'PSYCHOSOCIAL'
                    WHEN h.factor = 'biomecanico' THEN 'ERGONOMIC'
                    WHEN h.factor = 'quimico' THEN 'HAZARDOUS_CHEMICALS'
                    WHEN h.name ILIKE '%ruido%' THEN 'NOISE'
                    WHEN h.name ILIKE '%vibraci%' THEN 'VIBRATION'
                    WHEN h.name ILIKE '%radiaciones ionizantes%' THEN 'IONIZING_RADIATION'
                    WHEN h.name ILIKE '%altura%' THEN 'HEIGHTS'
                    WHEN h.name ILIKE '%confinado%' THEN 'CONFINED_SPACES'
                    WHEN h.name ILIKE '%el%ctric%' THEN 'ELECTRICAL'
                    WHEN h.name ILIKE '%temperatura%' OR h.name ILIKE '%calor%' THEN 'HEAT'
                    WHEN h.name ILIKE '%tr%nsito%' OR h.name ILIKE '%conducci%' THEN 'DRIVING'
                    ELSE NULL
                  END AS critical_activity_code
             FROM sst.risk_assessments r
             JOIN sst.hazard_catalog h ON h.id = r.hazard_id
            WHERE r.tenant_id = $1
              AND r.deleted_at IS NULL
              AND r.status IN ('activo','revisado')
              AND r.evaluation_date <= (now() AT TIME ZONE 'America/Bogota')::date
              AND r.risk_level IN ('importante','intolerable')
         ),
         mapped AS (
           SELECT * FROM high_risks WHERE critical_activity_code IS NOT NULL
         )
         SELECT DISTINCT ON (e.id, m.critical_activity_code)
                e.id AS employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                e.position_id, p.name AS position_name,
                e.area_id, a.name AS area_name,
                m.critical_activity_code,
                c.name AS critical_activity_name,
                m.risk_level, m.hazard_name, m.assessment_id, m.task, pe.frequency_months AS periodic_months,
                coalesce(p.risk_level::text, site.risk_level::text) AS arl_class
           FROM hr.employees e
           JOIN mapped m ON (m.area_id IS NOT NULL OR m.position_id IS NOT NULL)
            AND (m.site_id IS NULL OR m.site_id = e.site_id)
            AND (m.area_id IS NULL OR m.area_id = e.area_id)
            AND (m.position_id IS NULL OR m.position_id = e.position_id)
           JOIN sst.critical_activity_catalog c
             ON c.code = m.critical_activity_code AND c.is_active
           LEFT JOIN sst.profesiograms pg ON pg.tenant_id = e.tenant_id
            AND pg.position_id = e.position_id AND pg.status = 'vigente' AND pg.deleted_at IS NULL
            AND pg.effective_from <= (now() AT TIME ZONE 'America/Bogota')::date
            AND (pg.effective_to IS NULL OR pg.effective_to >= (now() AT TIME ZONE 'America/Bogota')::date)
           LEFT JOIN sst.profesiogram_exams pe ON pe.profesiogram_id = pg.id
            AND pe.tenant_id = e.tenant_id AND pe.exam_type = 'periodica' AND pe.is_required
           LEFT JOIN core.positions p ON p.id = e.position_id AND p.tenant_id = e.tenant_id AND p.deleted_at IS NULL
           LEFT JOIN core.areas a ON a.id = e.area_id AND a.tenant_id = e.tenant_id AND a.deleted_at IS NULL
           LEFT JOIN core.sites site ON site.id = e.site_id AND site.tenant_id = e.tenant_id AND site.deleted_at IS NULL
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated','inactive')
          ORDER BY e.id, m.critical_activity_code, m.risk_score DESC, m.evaluation_date DESC, m.assessment_id`;
