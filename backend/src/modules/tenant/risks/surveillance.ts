import { managementYearSql } from '../sst/management-year.js';
import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { HYGIENE_CATALOG } from '../hygiene/limits.js';
import type { RiskActor } from './service.js';

// Keep one decision per person and task. Multiple exams count once per person.
export const surveillanceSql = `
WITH planned AS (
 SELECT split_part(item->>'id','-sve-',2) AS assessment,
        jsonb_object_agg(kind,jsonb_build_object(
          'status',item->>'status',
          'date',CASE WHEN item->>'status'='executed' THEN item#>>'{execution_review,date}' END,
          'outcome',CASE WHEN item->>'status'='executed' THEN item#>>'{execution_review,outcome}' END
        )) AS follow_up
 FROM sst.cycles c
 CROSS JOIN (VALUES ('plan'),('training')) AS kinds(kind)
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.design->kind)='array'
   THEN c.design->kind ELSE '[]'::jsonb END) AS entries(item)
 WHERE c.tenant_id=$1 AND c.year=$2 AND item->>'id' LIKE kind || '-sve-%'
 GROUP BY 1
), latest AS (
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
), roster AS (
 SELECT e.site_id,e.area_id,e.position_id,e.id,sp.completed_at
 FROM hr.employees e LEFT JOIN hr.employee_sociodemographic_profiles sp
 ON sp.employee_id=e.id AND sp.tenant_id=e.tenant_id
 WHERE e.tenant_id=$1 AND e.deleted_at IS NULL AND e.employment_status NOT IN ('terminated','inactive')
 AND app.has_permission('employee.read') AND app.has_permission('sst.medical.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
), workforce AS (
 SELECT site_id,area_id,position_id,count(*)::int AS staff,count(completed_at)::int AS profiled
 FROM roster GROUP BY site_id,area_id,position_id
), reviewed AS (
 SELECT l.assessment_id,l.site_id,count(*)::int AS total
 FROM latest l JOIN roster r ON r.id=l.employee_id AND r.site_id=l.site_id
 JOIN sst.risk_assessments t ON t.tenant_id=$1 AND t.id=l.assessment_id
 AND t.area_id=r.area_id AND t.position_id=r.position_id
 WHERE l.decision IN ('confirmed','excluded') GROUP BY 1,2
), measures AS (
 SELECT DISTINCT employee_id FROM sst.occupational_recommendations
 WHERE tenant_id=$1 AND deleted_at IS NULL AND status='active' AND kind='restriction'
 AND app.has_tenant_wide_access() AND app.has_permission('sst.medical.read')
 AND (start_date IS NULL OR start_date<=(now() AT TIME ZONE 'America/Bogota')::date)
 AND (is_permanent OR end_date IS NULL OR end_date>=(now() AT TIME ZONE 'America/Bogota')::date)
), enrollments AS (
 SELECT lower(coalesce(nullif(metadata->>'employee_id',''),responsible_employee_id::text)) AS employee,
 array_agg(DISTINCT metadata->>'sve_program') AS programs
 FROM sst.management_records r WHERE tenant_id=$1 AND record_type='otro' AND deleted_at IS NULL
 AND status<>'cancelled' AND metadata->>'sve_program' IS NOT NULL
 AND ${managementYearSql}=$2::int
 AND app.has_permission('sst.medical.read') AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 GROUP BY 1
), exposure AS (
 SELECT l.assessment_id,l.site_id,count(*)::int AS confirmed,count(e.employee_id)::int AS examined,
 count(m.employee_id)::int AS restricted,
 jsonb_agg(v.programs) FILTER (WHERE v.employee IS NOT NULL) AS enrolled
 FROM latest l LEFT JOIN exams e USING(employee_id)
 LEFT JOIN measures m USING(employee_id) LEFT JOIN enrollments v ON v.employee=l.employee_id::text
 WHERE l.decision='confirmed' GROUP BY l.assessment_id,l.site_id
), guides AS (
 SELECT DISTINCT ON (item_id) item_id,data FROM sst.prevention_guides
 WHERE tenant_id=$1 AND year=$2 ORDER BY item_id,revision DESC
), measurements AS (
 SELECT area_id,factor::text AS factor,count(*)::int AS n,
 count(*) FILTER (WHERE result='warning')::int AS warnings,
 count(*) FILTER (WHERE result='exceeded')::int AS exceeded,
 max(measured_at) FILTER (WHERE result IN ('warning','exceeded')) AS last_alert
 FROM sst.environmental_measurements
 WHERE tenant_id=$1 AND deleted_at IS NULL
 AND measured_at>=make_date($2,1,1) AND measured_at<make_date($2+1,1,1)
 GROUP BY area_id,factor
)
SELECT r.id,r.task,planned.follow_up,s.id AS site_id,a.id AS area_id,p.id AS position_id,
 CASE WHEN access.allowed AND p.id IS NOT NULL THEN coalesce(w.staff,0) END AS staff,
 CASE WHEN access.allowed AND p.id IS NOT NULL THEN coalesce(w.profiled,0) END AS profiled,
 CASE WHEN access.allowed AND p.id IS NOT NULL THEN greatest(coalesce(w.staff,0)-coalesce(rv.total,0),0) END AS unreviewed,
 CASE WHEN access.allowed AND app.has_tenant_wide_access() THEN coalesce(x.restricted,0) END AS restricted,
 CASE WHEN access.allowed AND jsonb_array_length(g.data->'programs')>0 THEN
 (SELECT count(*)::int FROM jsonb_array_elements(x.enrolled) AS person(keys)
 WHERE person.keys ?| ARRAY(SELECT jsonb_array_elements_text(g.data->'programs'))) END AS enrolled,
 r.workers_exposed,h.name AS hazard,a.name AS area,s.name AS site,p.name AS position,
 CASE WHEN app.has_permission('employee.read') THEN coalesce(x.confirmed,0) END AS confirmed,
 CASE WHEN access.allowed THEN coalesce(x.examined,0) END AS examined,
 coalesce(g.data->'programs','[]'::jsonb) AS programs,
 coalesce(env.factors,'{}'::jsonb) AS factors,
 coalesce(env.alerts,'{}'::jsonb) AS environmental_alerts
FROM sst.risk_assessments r
LEFT JOIN planned ON planned.assessment=r.id::text
JOIN core.areas a ON a.id=r.area_id AND a.tenant_id=$1 AND a.deleted_at IS NULL
JOIN core.sites s ON s.id=a.site_id AND s.tenant_id=$1 AND s.deleted_at IS NULL
LEFT JOIN core.positions p ON p.id=r.position_id AND p.tenant_id=$1 AND p.deleted_at IS NULL
JOIN sst.hazard_catalog h ON h.id=r.hazard_id AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
CROSS JOIN (SELECT app.has_permission('employee.read') AND app.has_permission('sst.medical.read') AS allowed) access
LEFT JOIN workforce w ON w.site_id=s.id AND w.area_id=a.id AND w.position_id=p.id
LEFT JOIN reviewed rv ON rv.assessment_id=r.id AND rv.site_id=s.id
LEFT JOIN exposure x ON x.assessment_id=r.id AND x.site_id=s.id
LEFT JOIN LATERAL (SELECT item_id FROM sst.risk_catalog_revisions v
 WHERE v.tenant_id=$1 AND v.assessment_id=r.id ORDER BY revision DESC LIMIT 1) v ON true
LEFT JOIN sst.sg_catalog_items i ON i.id=v.item_id AND i.tenant_id=$1 AND i.is_active AND i.deleted_at IS NULL
LEFT JOIN guides g ON g.item_id=i.id AND g.data->>'enabled'='true'
LEFT JOIN LATERAL (
 SELECT jsonb_object_agg(f.code,coalesce(m.n,0)) AS factors,
 jsonb_object_agg(f.code,jsonb_build_object(
   'warnings',m.warnings,'exceeded',m.exceeded,'last_alert',m.last_alert
 )) FILTER (WHERE m.last_alert IS NOT NULL) AS alerts
 FROM jsonb_array_elements_text(g.data->'measurement') AS f(code)
 LEFT JOIN measurements m ON m.area_id=r.area_id AND m.factor=f.code
) env ON true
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
