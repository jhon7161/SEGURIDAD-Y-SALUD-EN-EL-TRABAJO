import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { RiskActor } from './service.js';

// A person can have multiple exposure revisions. Select the latest before filtering.
export const eppCoverageSql = `
WITH limits AS (
 SELECT least(make_date($2+1,1,1)-1,(now() AT TIME ZONE 'America/Bogota')::date) AS cutoff
), decisions AS (
 SELECT DISTINCT ON (assessment_id,employee_id) assessment_id,employee_id,site_id,decision
 FROM sst.employee_exposure_reviews WHERE tenant_id=$1 AND year=$2
 AND app.has_permission('employee.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 ORDER BY assessment_id,employee_id,revision DESC
), needs AS (
 SELECT r.id AS assessment,r.task,r.position_id,a.id AS area_id,a.name AS area,
 s.id AS site_id,s.name AS site,p.name AS position,h.name AS hazard,d.employee_id,
 m.epp_id,m.quantity,m.replacement_frequency_days,m.is_required,l.cutoff
 FROM decisions d
 JOIN sst.risk_assessments r ON r.id=d.assessment_id AND r.tenant_id=$1 AND r.deleted_at IS NULL
 JOIN core.areas a ON a.id=r.area_id AND a.tenant_id=$1 AND a.deleted_at IS NULL
 JOIN core.sites s ON s.id=d.site_id AND s.id=a.site_id AND s.tenant_id=$1 AND s.deleted_at IS NULL
 JOIN core.positions p ON p.id=r.position_id AND p.tenant_id=$1 AND p.deleted_at IS NULL
 JOIN sst.hazard_catalog h ON h.id=r.hazard_id AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
 CROSS JOIN limits l
 LEFT JOIN LATERAL (
   SELECT DISTINCT ON (v.epp_id) v.epp_id,v.quantity,v.replacement_frequency_days,v.is_required
   FROM sst.epp_position_matrix v JOIN sst.epp_catalog cat ON cat.id=v.epp_id AND cat.tenant_id=$1 AND cat.deleted_at IS NULL
   WHERE v.tenant_id=$1 AND v.position_id=r.position_id AND (v.area_id=a.id OR v.area_id IS NULL)
   AND (v.risk_assessment_id=r.id OR v.risk_assessment_id IS NULL)
   ORDER BY v.epp_id,(v.area_id IS NOT NULL) DESC,v.updated_at DESC,v.id
 ) m ON true
 WHERE d.decision='confirmed' AND r.site_id=s.id
), deliveries AS (
 SELECT DISTINCT ON (d.employee_id,d.site_id,d.area_id,d.position_id,i.epp_id)
 d.employee_id,d.site_id,d.area_id,d.position_id,i.epp_id,d.delivered_at,
 sum(i.quantity) AS units,min(i.expiration_date) AS expires
 FROM sst.epp_deliveries d JOIN sst.epp_delivery_items i ON i.delivery_id=d.id AND i.tenant_id=$1
 CROSS JOIN limits l
 WHERE d.tenant_id=$1 AND d.status='completada' AND app.has_permission('employee.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(d.site_id))
 AND EXISTS (SELECT 1 FROM needs n WHERE n.employee_id=d.employee_id AND n.epp_id=i.epp_id AND n.site_id=d.site_id AND n.area_id=d.area_id AND n.position_id=d.position_id)
 AND d.delivered_at < ((l.cutoff+1)::timestamp AT TIME ZONE 'America/Bogota')
 GROUP BY d.employee_id,d.site_id,d.area_id,d.position_id,i.epp_id,d.delivered_at,d.id
 ORDER BY d.employee_id,d.site_id,d.area_id,d.position_id,i.epp_id,d.delivered_at DESC,d.id DESC
), returns AS (
 SELECT r.employee_id,i.epp_id,max(r.returned_at) AS last_return
 FROM sst.epp_returns r JOIN sst.epp_return_items i ON i.return_id=r.id AND i.tenant_id=$1
 CROSS JOIN limits l
 WHERE r.tenant_id=$1 AND r.returned_at < ((l.cutoff+1)::timestamp AT TIME ZONE 'America/Bogota')
 AND EXISTS (SELECT 1 FROM needs n WHERE n.employee_id=r.employee_id AND n.epp_id=i.epp_id)
 GROUP BY r.employee_id,i.epp_id
), grouped AS (
 SELECT n.assessment,n.task,n.area,n.site,n.site_id,n.position,n.hazard,n.epp_id,n.quantity,
 n.is_required,n.replacement_frequency_days,n.cutoff::text AS cutoff,count(*)::int AS exposed,
 count(d.delivered_at)::int AS delivered,
 count(*) FILTER (WHERE b.last_return>=d.delivered_at OR d.units<n.quantity)::int AS review,
 count(*) FILTER (WHERE d.expires<n.cutoff OR (n.replacement_frequency_days>0 AND
 (d.delivered_at AT TIME ZONE 'America/Bogota')::date+n.replacement_frequency_days<=n.cutoff))::int AS due
 FROM needs n LEFT JOIN deliveries d USING(employee_id,site_id,area_id,position_id,epp_id)
 LEFT JOIN returns b ON b.employee_id=n.employee_id AND b.epp_id=n.epp_id
 GROUP BY n.assessment,n.task,n.area,n.site,n.site_id,n.position,n.hazard,n.epp_id,n.quantity,
 n.is_required,n.replacement_frequency_days,n.cutoff
)
SELECT g.*,e.name AS equipment,e.is_special,
 CASE WHEN g.epp_id IS NULL THEN NULL WHEN e.is_special THEN (
 SELECT count(*)::int FROM sst.epp_special_items k WHERE k.tenant_id=$1 AND k.site_id=g.site_id
 AND k.epp_id=g.epp_id AND k.state='operativo' AND k.assigned_employee_id IS NULL
 AND (k.expiration_date IS NULL OR k.expiration_date>=current_date)
 AND (k.next_inspection_at IS NULL OR k.next_inspection_at>=current_date))
 ELSE greatest(0,coalesce(i.quantity_on_hand,0)-coalesce(i.quantity_reserved,0))::int END AS available
 FROM grouped g LEFT JOIN sst.epp_catalog e ON e.id=g.epp_id AND e.tenant_id=$1
 LEFT JOIN sst.epp_inventory i ON i.site_id=g.site_id AND i.tenant_id=$1 AND i.epp_id=g.epp_id AND i.batch='GENERAL'
 ORDER BY g.due DESC,g.review DESC,g.site,g.area,g.position,g.task,e.name,g.assessment`;

export async function eppCoverage(pool: Pool, actor: RiskActor, year: number) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const { rows } = await client.query(eppCoverageSql, [
        actor.tenantId,
        year,
      ]);
      return { year, items: rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
