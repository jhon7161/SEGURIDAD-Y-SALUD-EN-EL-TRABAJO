import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import type { IndicatorActor } from './indicator-service.js';

export const returnReviewSql = `
WITH bounds AS (
 SELECT make_date($2,1,1) AS first_day,
 (now() AT TIME ZONE 'America/Bogota')::date AS today,
 least(make_date($2+1,1,1)-1,(now() AT TIME ZONE 'America/Bogota')::date) AS cutoff
), cohort AS (
 SELECT r.employee_id,max(r.end_date) AS last_day
 FROM hr.employee_requests r CROSS JOIN bounds b
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.status='approved'
 AND r.request_type='incapacidad' AND r.end_date BETWEEN b.first_day AND b.cutoff
 AND r.end_date<b.today AND r.employee_id IS NOT NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(r.site_id))
 GROUP BY r.employee_id
), exams AS (
 SELECT DISTINCT e.employee_id
 FROM sst.occupational_exams e JOIN cohort c USING(employee_id) CROSS JOIN bounds b
 WHERE e.tenant_id=$1 AND e.deleted_at IS NULL AND e.exam_type='post_incapacidad'
 AND e.status IN ('performed','pending_result','finished')
 AND e.performed_date>c.last_day AND e.performed_date<=b.cutoff
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
), moves AS (
 SELECT r.employee_id,bool_or(a.id IS NULL OR a.status<>'verified') AS review
 FROM hr.job_relocations r JOIN cohort c USING(employee_id) CROSS JOIN bounds b
 LEFT JOIN sst.management_records a ON a.tenant_id=r.tenant_id AND a.deleted_at IS NULL
 AND a.record_type='mejora' AND a.status<>'cancelled'
 AND a.metadata->>'source'='job_relocation' AND a.metadata->>'relocation_id'=r.id::text
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.status='applied'
 AND r.effective_date>c.last_day AND r.effective_date<=b.cutoff
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(r.destination_site_id))
 GROUP BY r.employee_id
), open_sve AS (
 SELECT coalesce(nullif(m.metadata->>'employee_id',''),m.responsible_employee_id::text) AS person,
 coalesce(m.due_date::text,nullif(m.metadata->>'next_evaluation_date','')) AS due
 FROM sst.management_records m
 WHERE m.tenant_id=$1 AND m.deleted_at IS NULL AND m.record_type='otro'
 AND m.status IN ('planned','in_progress') AND m.metadata->>'sve_program' IS NOT NULL
 AND '3.1.4'=ANY(m.standard_codes)
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(m.site_id))
), sve AS (
 SELECT person,bool_or(due IS NULL OR due<b.today::text) AS review
 FROM open_sve CROSS JOIN bounds b GROUP BY person
)
SELECT count(*)::int AS workers,count(e.employee_id)::int AS exams,
 count(m.employee_id)::int AS moves,count(*) FILTER(WHERE m.review)::int AS pending_moves,
 count(s.person)::int AS open_sve,count(*) FILTER(WHERE s.review)::int AS pending_sve
 FROM cohort c LEFT JOIN exams e USING(employee_id) LEFT JOIN moves m USING(employee_id)
 LEFT JOIN sve s ON s.person=c.employee_id::text`;

export function returnReview(pool: Pool, actor: IndicatorActor, year: number) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );
    const access = await client.query(
      "SELECT app.has_permission('employee.read') AND app.has_permission('sst.medical.read') AND app.has_permission('sst.read') AS allowed",
    );
    if (!access.rows[0]?.allowed)
      throw new AppError(
        'forbidden',
        'Se requiere acceso a trabajadores, SST y salud ocupacional.',
        403,
      );
    return (await client.query(returnReviewSql, [actor.tenantId, year]))
      .rows[0];
  });
}
