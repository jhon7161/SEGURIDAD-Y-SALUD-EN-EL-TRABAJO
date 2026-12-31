import { managementYearSql } from './management-year.js';
import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import type { ManagementActor } from './management-service.js';

// Current assignments are derived on read. Completing or reassigning an action removes it automatically.
export const deadlinesSql = `
WITH clock AS (SELECT (now() AT TIME ZONE 'America/Bogota')::date AS today),
tasks AS (
SELECT CASE r.metadata->>'source'
 WHEN 'area_inspection' THEN 'inspection'
 WHEN 'committee_meeting' THEN 'committee'
 WHEN 'emergency_drill' THEN 'emergency'
 ELSE 'improvement' END AS kind,r.id::text AS id,r.title,r.due_date::text AS due,
 ${managementYearSql} AS year,
 (r.due_date-c.today)::int AS days
 FROM sst.management_records r CROSS JOIN clock c
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.record_type='mejora'
 AND r.status IN ('planned','in_progress') AND r.due_date<=c.today+30
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(r.site_id))
 AND (
   r.responsible_user_id = $2
   OR (
     r.responsible_user_id IS NULL
     AND EXISTS (
       SELECT 1 FROM hr.employees e
        WHERE e.tenant_id = r.tenant_id
          AND e.id = r.responsible_employee_id
          AND e.user_id = $2
          AND e.deleted_at IS NULL
          AND e.employment_status NOT IN ('terminated', 'inactive')
     )
   )
   OR (
     app.has_permission('sst.manage')
     AND (
       (
         r.responsible_user_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM core.memberships m
            WHERE m.tenant_id = r.tenant_id
              AND m.user_id = r.responsible_user_id
              AND m.status = 'active'
              AND m.deleted_at IS NULL
         )
       )
       OR (
         r.responsible_user_id IS NULL
         AND r.responsible_employee_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1
             FROM hr.employees e
             JOIN core.memberships m
               ON m.tenant_id = e.tenant_id
              AND m.user_id = e.user_id
              AND m.status = 'active'
              AND m.deleted_at IS NULL
            WHERE e.tenant_id = r.tenant_id
              AND e.id = r.responsible_employee_id
              AND e.deleted_at IS NULL
              AND e.employment_status NOT IN ('terminated', 'inactive')
         )
       )
     )
   )
 )
 UNION ALL
 SELECT k.kind, item->>'id',coalesce(item->>'activity',item->>'topic'),deadline.d::text,
 y.year,(deadline.d-c.today)::int
 FROM sst.cycles y CROSS JOIN clock c
 CROSS JOIN (VALUES ('plan'),('training')) k(kind)
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(y.design->k.kind)='array' THEN y.design->k.kind ELSE '[]'::jsonb END) AS entries(item)
 CROSS JOIN LATERAL (
 SELECT (make_date(y.year,max(m::int),1)+interval '1 month - 1 day')::date AS d
 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(item->'months')='array' THEN item->'months' ELSE '[]'::jsonb END) AS months(m)
 WHERE m ~ '^([1-9]|1[0-2])$'
 ) deadline
 WHERE y.tenant_id=$1 AND y.status<>'closed' AND item->>'status'='planned'
 AND deadline.d<=c.today+30
 AND (
   item->>'notify_user_id'=($2::uuid)::text
   OR (
     app.has_permission('sst.manage')
     AND NOT EXISTS (
       SELECT 1 FROM core.memberships m
        WHERE m.tenant_id = y.tenant_id
          AND m.user_id::text = coalesce(item->>'notify_user_id', '')
          AND m.status = 'active'
          AND m.deleted_at IS NULL
     )
   )
 )
)
SELECT * FROM tasks ORDER BY due,kind,id`;

export function personalDeadlines(pool: Pool, actor: ManagementActor) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );
    const result = await client.query(deadlinesSql, [
      actor.tenantId,
      actor.userId,
    ]);
    return { items: result.rows };
  });
}
