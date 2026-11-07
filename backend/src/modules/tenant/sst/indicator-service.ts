import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface IndicatorActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export async function getMonthlyWorkHours(
  pool: Pool,
  actor: IndicatorActor,
  month: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        total_hours: number;
        workers: number;
        shifts: number;
        absences: number;
      }>(
        `SELECT coalesce(sum(s.hours), 0)::float8 AS total_hours,
                count(DISTINCT s.employee_id)::int AS workers,
                count(*)::int AS shifts,
                count(*) FILTER (WHERE s.absence_type IS NOT NULL)::int AS absences
           FROM nm.shift_assignments s
          WHERE s.tenant_id = $1
            AND s.deleted_at IS NULL
            AND s.absence_type IS NULL
            AND s.shift_date >= ($2 || '-01')::date
            AND s.shift_date < (($2 || '-01')::date + interval '1 month')`,
        [actor.tenantId, month],
      );
      return {
        month,
        total_hours: result.rows[0]?.total_hours ?? 0,
        workers: result.rows[0]?.workers ?? 0,
        shifts: result.rows[0]?.shifts ?? 0,
        absences: result.rows[0]?.absences ?? 0,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
