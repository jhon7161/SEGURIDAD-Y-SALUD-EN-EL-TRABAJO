import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { HYGIENE_CATALOG } from '../hygiene/limits.js';
import type { RiskActor } from './service.js';

// Keep one decision per person and task. Multiple exams count once per person.
export const surveillanceSql = `
WITH latest AS (
 SELECT DISTINCT ON (assessment_id,employee_id) assessment_id,employee_id,decision,site_id
 FROM sst.employee_exposure_reviews
 WHERE tenant_id=$1 AND year=$2 AND app.has_permission('employee.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 ORDER BY assessment_id,employee_id,revision DESC
), exams AS (
 SELECT DISTINCT employee_id FROM sst.occupational_exams
 WHERE tenant_id=$1 AND deleted_at IS NULL AND app.has_permission('employee.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 AND status IN ('performed','pending_result','finished')
 AND performed_date>=make_date($2,1,1) AND performed_date<make_date($2+1,1,1)
), exposure AS (
 SELECT l.assessment_id,l.site_id,count(*)::int AS confirmed,count(e.employee_id)::int AS examined
 FROM latest l LEFT JOIN exams e USING(employee_id)
 WHERE l.decision='confirmed' GROUP BY l.assessment_id,l.site_id
), guides AS (
 SELECT DISTINCT ON (item_id) item_id,data FROM sst.prevention_guides
 WHERE tenant_id=$1 AND year=$2 ORDER BY item_id,revision DESC
), measurements AS (
 SELECT area_id,factor::text AS factor,count(*)::int AS n
 FROM sst.environmental_measurements
 WHERE tenant_id=$1 AND deleted_at IS NULL
 AND measured_at>=make_date($2,1,1) AND measured_at<make_date($2+1,1,1)
 GROUP BY area_id,factor
)
SELECT r.id,r.task,r.workers_exposed,h.name AS hazard,a.name AS area,s.name AS site,p.name AS position,
 CASE WHEN app.has_permission('employee.read') THEN coalesce(x.confirmed,0) END AS confirmed,
 CASE WHEN app.has_permission('employee.read') THEN coalesce(x.examined,0) END AS examined,
 coalesce(g.data->'programs','[]'::jsonb) AS programs,
 coalesce((SELECT jsonb_object_agg(f.code,coalesce(m.n,0))
 FROM jsonb_array_elements_text(g.data->'measurement') AS f(code)
 LEFT JOIN measurements m ON m.area_id=r.area_id AND m.factor=f.code),'{}'::jsonb) AS factors
FROM sst.risk_assessments r
JOIN core.areas a ON a.id=r.area_id AND a.tenant_id=$1 AND a.deleted_at IS NULL
JOIN core.sites s ON s.id=a.site_id AND s.tenant_id=$1 AND s.deleted_at IS NULL
LEFT JOIN core.positions p ON p.id=r.position_id AND p.tenant_id=$1 AND p.deleted_at IS NULL
JOIN sst.hazard_catalog h ON h.id=r.hazard_id AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
LEFT JOIN exposure x ON x.assessment_id=r.id AND x.site_id=s.id
LEFT JOIN LATERAL (SELECT item_id FROM sst.risk_catalog_revisions v
 WHERE v.tenant_id=$1 AND v.assessment_id=r.id ORDER BY revision DESC LIMIT 1) v ON true
LEFT JOIN sst.sg_catalog_items i ON i.id=v.item_id AND i.tenant_id=$1 AND i.is_active AND i.deleted_at IS NULL
LEFT JOIN guides g ON g.item_id=i.id AND g.data->>'enabled'='true'
WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.status IN ('activo','revisado')
 AND (r.site_id IS NULL OR r.site_id=a.site_id)
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(s.id))
 AND ((r.evaluation_date>=make_date($2,1,1) AND r.evaluation_date<make_date($2+1,1,1))
 OR EXISTS (SELECT 1 FROM sst.gtc_evaluations z WHERE z.tenant_id=$1 AND z.assessment_id=r.id AND z.year=$2))
ORDER BY s.name,a.name,p.name,r.task,r.id`;

export async function surveillance(pool: Pool, actor: RiskActor, year: number) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const { rows } = await client.query(surveillanceSql, [
        actor.tenantId,
        year,
      ]);
      return {
        year,
        items: rows,
        labels: Object.fromEntries(
          HYGIENE_CATALOG.map((f) => [f.code, f.label]),
        ),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
