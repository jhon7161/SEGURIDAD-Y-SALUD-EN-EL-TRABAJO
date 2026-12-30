import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export const validIncapacityLink = `er.id = s.absence_request_id
            AND er.tenant_id = s.tenant_id AND er.employee_id = s.employee_id
            AND er.deleted_at IS NULL AND er.status = 'approved'
            AND er.request_type = 'incapacidad'
            AND s.shift_date BETWEEN er.start_date AND coalesce(er.end_date, er.start_date)`;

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
  classified_days: number;
  incapacity_days: number;
  soat_cases: number;
  license_cases: number;
  calamity_cases: number;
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
        classified_days: number;
        incapacity_days: number;
        soat_cases: number;
        license_cases: number;
        calamity_cases: number;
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
                  )::int AS work_incapacity_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type = 'incapacidad'
                    AND er.incapacity_origin IN ('eps','arl'))::int AS classified_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type = 'incapacidad')::int AS incapacity_days,
                (
                  SELECT count(*)::int
                    FROM hr.employee_requests req
                   WHERE req.tenant_id = $1
                     AND req.deleted_at IS NULL
                     AND req.status = 'approved'
                     AND req.request_type = 'soat'
                     AND req.start_date >= ($2 || '-01')::date
                     AND req.start_date < (($2 || '-01')::date + interval '1 month')
                ) AS soat_cases,
                (
                  SELECT count(*)::int
                    FROM hr.employee_requests req
                   WHERE req.tenant_id = $1
                     AND req.deleted_at IS NULL
                     AND req.status = 'approved'
                     AND req.request_type = 'licencia'
                     AND req.start_date >= ($2 || '-01')::date
                     AND req.start_date < (($2 || '-01')::date + interval '1 month')
                ) AS license_cases,
                (
                  SELECT count(*)::int
                    FROM hr.employee_requests req
                   WHERE req.tenant_id = $1
                     AND req.deleted_at IS NULL
                     AND req.status = 'approved'
                     AND req.request_type = 'calamidad'
                     AND req.start_date >= ($2 || '-01')::date
                     AND req.start_date < (($2 || '-01')::date + interval '1 month')
                ) AS calamity_cases
           FROM nm.shift_assignments s
           LEFT JOIN hr.employee_requests er
             ON ${validIncapacityLink}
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
        classified_days: result.rows[0]?.classified_days ?? 0,
        incapacity_days: result.rows[0]?.incapacity_days ?? 0,
        work_incapacity_days: result.rows[0]?.work_incapacity_days ?? 0,
        soat_cases: result.rows[0]?.soat_cases ?? 0,
        license_cases: result.rows[0]?.license_cases ?? 0,
        calamity_cases: result.rows[0]?.calamity_cases ?? 0,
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
        `WITH shift_months AS (
           SELECT to_char(date_trunc('month', s.shift_date), 'YYYY-MM') AS month,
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
                    )::int AS work_incapacity_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type = 'incapacidad'
                    AND er.incapacity_origin IN ('eps','arl'))::int AS classified_days,
                count(DISTINCT (s.employee_id, s.shift_date))
                  FILTER (WHERE s.absence_type = 'incapacidad')::int AS incapacity_days
             FROM nm.shift_assignments s
             LEFT JOIN hr.employee_requests er
               ON ${validIncapacityLink}
            WHERE s.tenant_id = $1
              AND s.deleted_at IS NULL
              AND s.shift_date >= make_date($2, 1, 1)
              AND s.shift_date < make_date($2 + 1, 1, 1)
            GROUP BY 1
         ),
         request_months AS (
           SELECT to_char(date_trunc('month', req.start_date), 'YYYY-MM') AS month,
                  count(*) FILTER (WHERE req.request_type = 'soat')::int AS soat_cases,
                  count(*) FILTER (WHERE req.request_type = 'licencia')::int AS license_cases,
                  count(*) FILTER (WHERE req.request_type = 'calamidad')::int AS calamity_cases
             FROM hr.employee_requests req
            WHERE req.tenant_id = $1
              AND req.deleted_at IS NULL
              AND req.status = 'approved'
              AND req.request_type IN ('soat', 'licencia', 'calamidad')
              AND req.start_date >= make_date($2, 1, 1)
              AND req.start_date < make_date($2 + 1, 1, 1)
            GROUP BY 1
         ),
         months AS (
           SELECT month FROM shift_months
           UNION
           SELECT month FROM request_months
         )
         SELECT m.month,
                coalesce(sm.total_hours, 0)::float8 AS total_hours,
                coalesce(sm.workers, 0)::int AS workers,
                coalesce(sm.shifts, 0)::int AS shifts,
                coalesce(sm.scheduled_days, 0)::int AS scheduled_days,
                coalesce(sm.absences, 0)::int AS absences,
                coalesce(sm.common_incapacity_days, 0)::int AS common_incapacity_days,
                coalesce(sm.classified_days, 0)::int AS classified_days,
                coalesce(sm.incapacity_days, 0)::int AS incapacity_days,
                coalesce(sm.work_incapacity_days, 0)::int AS work_incapacity_days,
                coalesce(rm.soat_cases, 0)::int AS soat_cases,
                coalesce(rm.license_cases, 0)::int AS license_cases,
                coalesce(rm.calamity_cases, 0)::int AS calamity_cases
           FROM months m
           LEFT JOIN shift_months sm USING (month)
           LEFT JOIN request_months rm USING (month)
          ORDER BY m.month`,
        [actor.tenantId, year],
      );
      return { year, months: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
