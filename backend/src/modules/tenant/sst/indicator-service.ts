import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface IndicatorActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface MonthlyWorkHours {
  month: string;
  total_hours: number;
  workers: number;
  shifts: number;
  scheduled_days: number;
  absences: number;
  common_incapacity_days: number;
  work_incapacity_days: number;
}

export interface YearWorkHours {
  year: number;
  months: MonthlyWorkHours[];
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
        scheduled_days: number;
        absences: number;
        common_incapacity_days: number;
        work_incapacity_days: number;
      }>(
        `SELECT coalesce(sum(s.hours) FILTER (WHERE s.absence_type IS NULL), 0)::float8 AS total_hours,
                count(DISTINCT s.employee_id)::int AS workers,
                count(*) FILTER (WHERE s.absence_type IS NULL)::int AS shifts,
                count(DISTINCT (s.employee_id, s.shift_date))::int AS scheduled_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type IS NOT NULL)::int AS absences,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (
                    WHERE s.absence_type = 'incapacidad'
                      AND er.incapacity_origin = 'eps'
                  )::int AS common_incapacity_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (
                    WHERE s.absence_type = 'incapacidad'
                      AND er.incapacity_origin = 'arl'
                  )::int AS work_incapacity_days
           FROM nm.shift_assignments s
           LEFT JOIN hr.employee_requests er
             ON er.id = s.absence_request_id
            AND er.tenant_id = s.tenant_id
            AND er.deleted_at IS NULL
          WHERE s.tenant_id = $1
            AND s.deleted_at IS NULL
            AND s.shift_date >= ($2 || '-01')::date
            AND s.shift_date < (($2 || '-01')::date + interval '1 month')`,
        [actor.tenantId, month],
      );
      return {
        month,
        total_hours: result.rows[0]?.total_hours ?? 0,
        workers: result.rows[0]?.workers ?? 0,
        shifts: result.rows[0]?.shifts ?? 0,
        scheduled_days: result.rows[0]?.scheduled_days ?? 0,
        absences: result.rows[0]?.absences ?? 0,
        common_incapacity_days: result.rows[0]?.common_incapacity_days ?? 0,
        work_incapacity_days: result.rows[0]?.work_incapacity_days ?? 0,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getYearWorkHours(
  pool: Pool,
  actor: IndicatorActor,
  year: number,
): Promise<YearWorkHours> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<MonthlyWorkHours>(
        `SELECT to_char(date_trunc('month', s.shift_date), 'YYYY-MM') AS month,
                coalesce(sum(s.hours) FILTER (WHERE s.absence_type IS NULL), 0)::float8 AS total_hours,
                count(DISTINCT s.employee_id)::int AS workers,
                count(*) FILTER (WHERE s.absence_type IS NULL)::int AS shifts,
                count(DISTINCT (s.employee_id, s.shift_date))::int AS scheduled_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type IS NOT NULL)::int AS absences,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (
                    WHERE s.absence_type = 'incapacidad'
                      AND er.incapacity_origin = 'eps'
                  )::int AS common_incapacity_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (
                    WHERE s.absence_type = 'incapacidad'
                      AND er.incapacity_origin = 'arl'
                  )::int AS work_incapacity_days
           FROM nm.shift_assignments s
           LEFT JOIN hr.employee_requests er
             ON er.id = s.absence_request_id
            AND er.tenant_id = s.tenant_id
            AND er.deleted_at IS NULL
          WHERE s.tenant_id = $1
            AND s.deleted_at IS NULL
            AND s.shift_date >= make_date($2, 1, 1)
            AND s.shift_date < make_date($2 + 1, 1, 1)
          GROUP BY 1
          ORDER BY 1`,
        [actor.tenantId, year],
      );
      return { year, months: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
