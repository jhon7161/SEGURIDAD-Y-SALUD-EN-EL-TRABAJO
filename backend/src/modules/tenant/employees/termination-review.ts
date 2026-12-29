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
