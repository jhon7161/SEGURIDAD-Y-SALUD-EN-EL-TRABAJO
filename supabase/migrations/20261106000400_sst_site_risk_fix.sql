-- La sede sin actividad ni riesgo propio hereda el riesgo de la empresa para
-- mostrarlo, pero no debe convertirse por sí sola en una sede de alto riesgo
-- que fuerce los 60 estándares. El riesgo de la empresa ya se evalúa aparte.
BEGIN;

CREATE OR REPLACE FUNCTION app.max_site_risk(p_tenant_id uuid)
RETURNS app.risk_level
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT risk
    FROM (
      SELECT COALESCE(ss.risk_override, sa.risk_level, s.risk_level) AS risk
        FROM core.sites s
        LEFT JOIN sst.site_activity_settings ss ON ss.site_id = s.id
        LEFT JOIN sst.sgrl_activities sa
          ON sa.code = ss.activity_code AND sa.is_active
       WHERE s.tenant_id = p_tenant_id
         AND s.deleted_at IS NULL
         AND s.status = 'active'
    ) site_risks
   WHERE risk IS NOT NULL
   ORDER BY app.risk_level_rank(risk) DESC
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION app.max_site_risk(uuid) TO app_backend;

COMMIT;
