import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { RiskActor } from './service.js';

// Each source is grouped separately so drills and members never multiply threats.
export const readinessSql = `
WITH latest AS (
 SELECT DISTINCT ON (entry_id) entry_id,payload
 FROM sst.annual_reviews
 WHERE tenant_id=$1 AND year=$2 AND kind='threat'
 ORDER BY entry_id,revision DESC
), threats AS (
 SELECT payload->>'site' AS site,
 jsonb_agg(jsonb_build_object('id',entry_id,'title',payload->>'title','origin',payload->>'origin',
 'people',payload->>'people','resources',payload->>'resources','processes',payload->>'processes',
 'response',payload->>'response','score',payload->'score','action',payload->>'action',
 'responsible',payload->>'responsible','due',payload->>'due','verified',payload->'verified')
 ORDER BY (payload->>'score')::int DESC NULLS LAST,entry_id) AS items
 FROM latest GROUP BY 1
), plans AS (
 SELECT site_id,jsonb_agg(jsonb_build_object('id',id,'site_id',site_id,'title',title,'version',version)
 ORDER BY title,id) AS items
 FROM sst.emergency_plans WHERE tenant_id=$1 AND deleted_at IS NULL AND status='active'
 AND (effective_date IS NULL OR effective_date <= current_date) GROUP BY site_id
), brigades AS (
 SELECT b.site_id,jsonb_agg(DISTINCT jsonb_build_object('id',b.id,'site_id',b.site_id,'name',b.name,'plan_id',b.plan_id)) AS items,
 count(DISTINCT m.employee_id)::int AS members
 FROM sst.emergency_brigades b LEFT JOIN sst.emergency_brigade_members m
 ON m.brigade_id=b.id AND m.tenant_id=b.tenant_id AND m.deleted_at IS NULL AND m.status='active'
 WHERE b.tenant_id=$1 AND b.deleted_at IS NULL AND b.status='active' GROUP BY b.site_id
), drills AS (
 SELECT site_id,count(*) FILTER (WHERE status='executed')::int AS executed,
 count(*) FILTER (WHERE status='planned')::int AS planned
 FROM sst.emergency_drills WHERE tenant_id=$1 AND deleted_at IS NULL AND drill_type='simulacro'
 AND extract(year FROM CASE WHEN status='executed' THEN (executed_at AT TIME ZONE 'America/Bogota')::date ELSE scheduled_date END)=$2
 GROUP BY site_id
), improvements AS (
 SELECT m.site_id,m.metadata->>'equipment_id' AS equipment,
 jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'start',m.start_date,
 'due',m.due_date,'status',m.status,'responsible',m.metadata->>'responsible',
 'effectiveness',m.metadata->>'effectiveness','event',m.metadata->>'equipment_event_id',
 'overdue',coalesce(m.status NOT IN ('completed','verified') AND
 m.due_date < (now() AT TIME ZONE 'America/Bogota')::date,false))
 ORDER BY m.due_date,m.id) AS items
 FROM sst.management_records m
 WHERE m.tenant_id=$1 AND m.deleted_at IS NULL AND m.record_type='mejora'
 AND m.status <> 'cancelled' AND m.metadata->>'source'='equipment_inspection'
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(m.site_id))
 GROUP BY 1,2
), equipment AS (
 SELECT e.site_id,count(*) FILTER (WHERE status='active')::int AS active,
 count(*) FILTER (WHERE status='in_maintenance')::int AS maintenance,
 jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'code',e.code,'status',e.status,
 'event',i.id,'improvements',coalesce(a.items,'[]'::jsonb),'last',i.event_date,'next',i.next_date,'result',i.result,'overdue',coalesce(i.next_date<today,false))
 ORDER BY i.next_date,e.name,e.id) AS inspections
 FROM sst.equipment e
 CROSS JOIN (SELECT (now() AT TIME ZONE 'America/Bogota')::date AS today) clock
 LEFT JOIN LATERAL (
   SELECT ev.id,event_date,next_date,result FROM sst.equipment_events ev
   WHERE ev.tenant_id=e.tenant_id AND ev.equipment_id=e.id AND ev.deleted_at IS NULL
   AND ev.kind='inspection' AND ev.event_date<=today
   ORDER BY event_date DESC,created_at DESC,id DESC LIMIT 1
 ) i ON true
 LEFT JOIN improvements a ON a.equipment=e.id::text AND a.site_id=e.site_id
 WHERE e.tenant_id=$1 AND e.deleted_at IS NULL AND e.status IN ('active','in_maintenance')
 AND concat_ws(' ',name,category) ~* '(extintor|botiqu|camilla|gabinete|hidrante|derrame|detector|desfibrilador|\\mdea\\M|emergencia|rescate)'
 GROUP BY e.site_id
)
SELECT s.id,s.name,EXISTS(SELECT 1 FROM sst.cycles WHERE tenant_id=$1 AND year=$2 AND status='active') AS editable,coalesce(t.items,'[]'::jsonb) AS threats,coalesce(p.items,'[]'::jsonb) AS plans,
 coalesce(b.items,'[]'::jsonb) AS brigades,coalesce(b.members,0) AS members,
 coalesce(d.executed,0) AS executed,coalesce(d.planned,0) AS planned,
 coalesce(e.inspections,'[]'::jsonb) AS inspections,coalesce(e.active,0) AS active,coalesce(e.maintenance,0) AS maintenance
 FROM core.sites s LEFT JOIN threats t ON t.site=s.id::text LEFT JOIN plans p ON p.site_id=s.id
 LEFT JOIN brigades b ON b.site_id=s.id LEFT JOIN drills d ON d.site_id=s.id LEFT JOIN equipment e ON e.site_id=s.id
 WHERE s.tenant_id=$1 AND s.deleted_at IS NULL AND (app.has_tenant_wide_access() OR app.is_site_accessible(s.id))
 ORDER BY s.name,s.id`;

export async function emergencyReadiness(
  pool: Pool,
  actor: RiskActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const { rows } = await client.query(readinessSql, [actor.tenantId, year]);
      return { year, items: rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
