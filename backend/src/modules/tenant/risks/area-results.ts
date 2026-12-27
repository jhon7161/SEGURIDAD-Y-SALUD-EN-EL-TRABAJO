import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { RiskActor } from './service.js';

// Una fila por valoración antes de agrupar. Las revisiones no multiplican controles.
const scopeSql = `
WITH areas AS (
 SELECT a.id,a.name,s.name AS site,a.site_id
 FROM core.areas a JOIN core.sites s ON s.id=a.site_id AND s.tenant_id=a.tenant_id
 WHERE a.tenant_id=$1 AND a.deleted_at IS NULL AND s.deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(a.site_id))
), annual AS (
 SELECT assessment_id,max(revision) AS revision,
   max((data->>'nr')::numeric) FILTER (WHERE revision=1) AS initial_nr,
   (array_agg((data->>'nr')::numeric ORDER BY revision DESC))[1] AS latest_nr
 FROM sst.gtc_evaluations
 WHERE tenant_id=$1 AND year=$2
 GROUP BY assessment_id
), scope AS (
 SELECT r.id,r.area_id,g.revision,g.initial_nr,g.latest_nr
 FROM sst.risk_assessments r
 LEFT JOIN annual g ON g.assessment_id=r.id
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(r.site_id))
 AND (r.area_id IS NULL OR EXISTS (SELECT 1 FROM areas visible WHERE visible.id=r.area_id))
 AND (g.revision IS NOT NULL OR (r.evaluation_date < make_date($2+1,1,1)
   AND (r.status <> 'cerrado' OR r.evaluation_date >= make_date($2,1,1))))
)`;

export const areaPendingSql = `${scopeSql}
 SELECT c.id,c.risk_assessment_id,c.description,c.responsible,c.due_date::text AS due_date,c.status,
   c.due_date < (now() AT TIME ZONE 'America/Bogota')::date AS overdue,
   r.task,r.workers_exposed,h.name AS hazard_name,a.name AS area_name,
   p.name AS position_name,x.latest_nr AS annual_nr
 FROM scope x JOIN sst.risk_assessments r ON r.id=x.id AND r.tenant_id=$1
 JOIN sst.risk_controls c ON c.risk_assessment_id=x.id AND c.tenant_id=$1
 LEFT JOIN areas a ON a.id=x.area_id
 LEFT JOIN core.positions p ON p.id=r.position_id AND p.tenant_id=$1
 LEFT JOIN sst.hazard_catalog h ON h.id=r.hazard_id AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
 WHERE x.area_id IS NOT DISTINCT FROM $3::uuid
 AND c.status NOT IN ('verificado','cerrado')
 ORDER BY c.due_date ASC NULLS LAST,c.id`;

export const areaResultsSql = `${scopeSql}, controls AS (
 SELECT c.risk_assessment_id,count(*) AS total,
   count(*) FILTER (WHERE c.verified_at IS NOT NULL AND c.status IN ('verificado','cerrado')) AS verified,
   count(*) FILTER (WHERE c.status NOT IN ('verificado','cerrado') AND
    c.due_date < (now() AT TIME ZONE 'America/Bogota')::date) AS overdue,
   count(*) FILTER (WHERE c.status='implementado') AS waiting
 FROM sst.risk_controls c JOIN scope r ON r.id=c.risk_assessment_id
 WHERE c.tenant_id=$1 GROUP BY c.risk_assessment_id
)
SELECT a.id AS area_id,coalesce(a.name,'Sin área activa') AS area,a.site,
 count(r.id)::int AS assessments, count(r.revision)::int AS evaluated,
 count(*) FILTER (WHERE r.revision>1)::int AS residual,
 count(*) FILTER (WHERE r.revision>1 AND r.latest_nr<r.initial_nr)::int AS reduced,
 count(*) FILTER (WHERE r.revision>1 AND r.latest_nr>r.initial_nr)::int AS increased,
 count(*) FILTER (WHERE r.revision>1 AND r.latest_nr=r.initial_nr)::int AS unchanged,
 coalesce(sum(c.total),0)::int AS controls,coalesce(sum(c.verified),0)::int AS verified,
 coalesce(sum(c.overdue),0)::int AS overdue,coalesce(sum(c.waiting),0)::int AS waiting
 FROM areas a FULL JOIN scope r ON r.area_id=a.id
 LEFT JOIN controls c ON c.risk_assessment_id=r.id
 GROUP BY a.id,a.name,a.site
 ORDER BY overdue DESC,increased DESC,a.site,a.name,a.id`;

// Aggregate actions before joining controls. A review belongs to the task,
// and only controls present in the latest annual snapshot share its result.
export const effectivenessSql = `${scopeSql}, actions AS (
 SELECT m.metadata->>'risk_control_id' AS control_id,
   m.metadata->>'risk_assessment_id' AS assessment_id,
   count(*) FILTER (WHERE m.metadata->>'effectiveness'='Eficaz')::int AS effective,
   count(*) FILTER (WHERE m.metadata->>'effectiveness'='No eficaz')::int AS failed,
   count(*) FILTER (WHERE m.status NOT IN ('verified','completed')
     AND m.due_date < (now() AT TIME ZONE 'America/Bogota')::date)::int AS overdue,
   count(*)::int AS total
 FROM sst.management_records m
 WHERE m.tenant_id=$1 AND m.record_type='mejora' AND m.deleted_at IS NULL
   AND m.status <> 'cancelled' AND m.metadata->>'risk_control_id' IS NOT NULL
   AND (app.has_tenant_wide_access() OR app.is_site_accessible(m.site_id))
   AND (m.metadata->>'risk_year' = ($2::int)::text OR
     (m.start_date < make_date($2,1,1) AND m.status NOT IN ('verified','completed')))
 GROUP BY 1,2
)
SELECT c.id, x.id AS assessment, c.description, r.task, h.name AS hazard,
 a.name AS area,a.site,c.responsible,c.status,
 x.initial_nr, x.latest_nr,
 coalesce(g.data::jsonb->'controls' @> jsonb_build_array(jsonb_build_object('id',c.id)),false)
   AND coalesce(x.revision>1,false) AS reviewed,
 coalesce(m.effective,0) AS effective,coalesce(m.failed,0) AS failed,
 coalesce(m.overdue,0) AS overdue,coalesce(m.total,0) AS total
 FROM scope x JOIN sst.risk_assessments r ON r.id=x.id AND r.tenant_id=$1
 JOIN sst.risk_controls c ON c.risk_assessment_id=x.id AND c.tenant_id=$1
 LEFT JOIN areas a ON a.id=x.area_id
 LEFT JOIN sst.hazard_catalog h ON h.id=r.hazard_id AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
 LEFT JOIN sst.gtc_evaluations g ON g.tenant_id=$1 AND g.assessment_id=x.id AND g.year=$2 AND g.revision=x.revision
 LEFT JOIN actions m ON m.control_id=c.id::text AND m.assessment_id=x.id::text
 ORDER BY overdue DESC,failed DESC,a.name,r.task,c.id`;

export async function areaResults(
  pool: Pool,
  actor: RiskActor,
  year: number,
  area?: string,
  effectiveness = false,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const { rows } =
        area === undefined
          ? await client.query(effectiveness ? effectivenessSql : areaResultsSql, [actor.tenantId, year])
          : await client.query(areaPendingSql, [
              actor.tenantId,
              year,
              area === 'unassigned' ? null : area,
            ]);
      return { year, items: rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
