import type { Pool } from 'pg';
import { z } from 'zod';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { logMedicalAccess, type MedicalAccessActor } from '../emo/access-log.js';

export const terminationReviewQuery = z.object({ date: z.string().date() });

export async function reviewTermination(
  pool: Pool,
  actor: MedicalAccessActor,
  employeeId: string,
  date: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const { rows } = await client.query<{
        shifts: boolean;
        medical: boolean;
        hire_date: string | null;
      }>(
        `SELECT e.hire_date::text,
                (app.has_permission('nm.shift.manage') OR app.has_permission('nm.payroll.manage')
                 OR app.has_permission('sst.manage') OR app.has_permission('employee_request.review')) AS shifts,
                (app.has_permission('sst.medical.read') AND app.has_permission('sst.read')
                 AND app.has_permission('employee.read')) AS medical
           FROM hr.employees e
          WHERE e.tenant_id = $1 AND e.id = $2 AND e.deleted_at IS NULL
            AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))`,
        [actor.tenantId, employeeId],
      );
      const access = rows[0];
      if (!access) throw new AppError('not_found', 'Colaborador no disponible.', 404);
      if (access.hire_date && date < access.hire_date) {
        throw new AppError('bad_request', 'La fecha de egreso es anterior al ingreso.', 400);
      }

      const shifts = access.shifts ? (await client.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM nm.shift_assignments
          WHERE tenant_id = $1 AND employee_id = $2 AND shift_date > $3::date
            AND status = 'scheduled' AND deleted_at IS NULL
            AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))`,
        [actor.tenantId, employeeId, date],
      )).rows[0]!.count : null;

      if (!access.medical) return { shifts, medical: null };
      // Solo estados y cantidades. Conservar las recomendaciones y su historial.
      const medical = await client.query<{ exam: string | null; restrictions: number }>(
        `SELECT (
           SELECT status::text FROM sst.occupational_exams
            WHERE tenant_id = $1 AND employee_id = $2 AND deleted_at IS NULL
              AND exam_type = 'egreso' AND status <> 'cancelled'
              AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
              AND ($4::date IS NULL OR coalesce(performed_date, scheduled_date,
                  (created_at AT TIME ZONE 'America/Bogota')::date) >= $4::date)
            ORDER BY created_at DESC, id DESC LIMIT 1
         ) AS exam, (
           SELECT count(*)::int FROM sst.occupational_recommendations
            WHERE tenant_id = $1 AND employee_id = $2 AND deleted_at IS NULL
              AND kind = 'restriction' AND status = 'active'
              AND (start_date IS NULL OR start_date <= $3::date)
              AND (is_permanent OR end_date IS NULL OR end_date >= $3::date)
         ) AS restrictions`,
        [actor.tenantId, employeeId, date, access.hire_date],
      );
      await logMedicalAccess(client, actor, {
        accessKind: 'list', employeeId, metadata: { source: 'termination_review' },
      });
      return { shifts, medical: medical.rows[0]! };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export const exitFollowUpSql = `
WITH retired AS MATERIALIZED (
 SELECT e.id,e.hire_date,e.termination_date,trim(concat_ws(' ',e.first_name,e.last_name)) AS name
 FROM hr.employees e WHERE e.tenant_id=$1 AND e.deleted_at IS NULL
 AND e.employment_status='terminated' AND e.termination_date IS NOT NULL
 AND ((SELECT app.has_tenant_wide_access()) OR app.is_site_accessible(e.site_id))
), movements AS (
 SELECT d.employee_id,di.epp_id,di.quantity AS units
 FROM retired e JOIN sst.epp_deliveries d ON d.employee_id=e.id
 JOIN sst.epp_delivery_items di ON di.delivery_id=d.id AND di.tenant_id=d.tenant_id
 WHERE d.tenant_id=$1 AND d.status::text IN ('completada','pendiente_aceptacion')
 UNION ALL
 SELECT r.employee_id,ri.epp_id,-ri.quantity FROM retired e JOIN sst.epp_returns r ON r.employee_id=e.id
 JOIN sst.epp_return_items ri ON ri.return_id=r.id AND ri.tenant_id=r.tenant_id WHERE r.tenant_id=$1
), pending AS (
 SELECT m.employee_id,m.epp_id,sum(m.units) AS units
 FROM movements m JOIN sst.epp_catalog c ON c.id=m.epp_id AND c.tenant_id=$1
 WHERE c.is_returnable GROUP BY m.employee_id,m.epp_id HAVING sum(m.units)>0
), followup AS MATERIALIZED (
 SELECT e.id,e.name,e.termination_date::text AS date,coalesce(p.units,0)::int AS units,
 NOT EXISTS (SELECT 1 FROM sst.sst_clearances c WHERE c.tenant_id=$1 AND c.employee_id=e.id
 AND c.status='issued' AND c.issued_at >= (e.termination_date::timestamp AT TIME ZONE 'America/Bogota')) AS clearance_pending,
 CASE WHEN $2::boolean THEN coalesce((
 SELECT x.status::text FROM sst.occupational_exams x WHERE x.tenant_id=$1 AND x.employee_id=e.id AND x.deleted_at IS NULL
 AND x.exam_type='egreso' AND x.status<>'cancelled'
 AND ((SELECT app.has_tenant_wide_access()) OR app.is_site_accessible(x.site_id))
 AND (e.hire_date IS NULL OR coalesce(x.performed_date,x.scheduled_date,(x.created_at AT TIME ZONE 'America/Bogota')::date)>=e.hire_date)
 ORDER BY x.created_at DESC,x.id DESC LIMIT 1
 ),'missing') END AS exam
 FROM retired e LEFT JOIN (SELECT employee_id,sum(units) AS units FROM pending GROUP BY employee_id) p ON p.employee_id=e.id
)
SELECT * FROM followup WHERE units>0 OR clearance_pending OR exam IN ('missing','pending','scheduled','pending_result') ORDER BY date,id`;

export async function listExitFollowUp(pool: Pool, actor: MedicalAccessActor) {
  try {
    return await withTransaction(pool, async client => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const permissions = await client.query<{ allowed: boolean; medical: boolean }>(
        `SELECT app.has_permission('employee.read') AND app.has_permission('sst.read')
         AND app.has_permission('sst.manage') AS allowed, app.has_permission('sst.medical.read') AS medical`,
      );
      const access = permissions.rows[0];
      if (!access?.allowed) throw new AppError('forbidden', 'Sin acceso al seguimiento de egresos.', 403);
      const { rows } = await client.query(exitFollowUpSql, [actor.tenantId, access.medical]);
      if (access.medical) await logMedicalAccess(client, actor, {
        accessKind: 'list', metadata: { source: 'exit_follow_up' },
      });
      return { items: rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
