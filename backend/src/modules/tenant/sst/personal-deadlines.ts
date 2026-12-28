import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import type { ManagementActor } from './management-service.js';

// Current assignments are derived on read. Completing or reassigning an action removes it automatically.
export const deadlinesSql = `
WITH clock AS (SELECT (now() AT TIME ZONE 'America/Bogota')::date AS today)
SELECT r.id,r.title,r.due_date::text AS due,
 extract(year FROM coalesce(r.start_date,r.created_at::date,r.due_date))::int AS year,
 (r.due_date-c.today)::int AS days
 FROM sst.management_records r CROSS JOIN clock c
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.record_type='mejora'
 AND r.status IN ('planned','in_progress') AND r.due_date<=c.today+30
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(r.site_id))
 AND (r.responsible_user_id=$2 OR (r.responsible_user_id IS NULL AND EXISTS (
   SELECT 1 FROM hr.employees e WHERE e.tenant_id=r.tenant_id AND e.id=r.responsible_employee_id
   AND e.user_id=$2 AND e.deleted_at IS NULL AND e.employment_status NOT IN ('terminated','inactive')
 )))
 ORDER BY r.due_date,r.id`;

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
