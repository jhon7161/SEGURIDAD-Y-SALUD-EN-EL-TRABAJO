-- ============================================================================
-- VAMOSTIO - Consolidado mensual para la rendición de cuentas SST (2.6.1)
-- Funciones SECURITY DEFINER que exponen solo agregados mensuales de turnos y
-- novedades, sin revelar registros individuales a roles de solo lectura.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.sst_monthly_absence_summary(
  p_tenant_id uuid,
  p_year integer
)
RETURNS TABLE (
  month text,
  shift_workers integer,
  scheduled_days integer,
  total_hours double precision,
  absences integer,
  approved_incapacities integer,
  approved_incapacity_days integer,
  common_incapacity_days integer,
  work_incapacity_days integer,
  pending_incapacities integer,
  approved_other_absence_days integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id()
     OR NOT app.has_permission('sst.read') THEN
    RAISE EXCEPTION 'No autorizado para consultar el consolidado SST'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH months AS (
    SELECT generate_series(
      make_date(p_year, 1, 1),
      make_date(p_year, 12, 1),
      interval '1 month'
    )::date AS month_start
  ),
  shifts AS (
    SELECT
      to_char(date_trunc('month', s.shift_date), 'YYYY-MM') AS month,
      count(DISTINCT s.employee_id)::int AS shift_workers,
      count(DISTINCT (s.employee_id, s.shift_date))::int AS scheduled_days,
      coalesce(sum(s.hours) FILTER (WHERE s.absence_type IS NULL), 0)::float8
        AS total_hours,
      count(DISTINCT (s.employee_id, s.shift_date))
        FILTER (WHERE s.absence_type IS NOT NULL)::int AS absences
    FROM nm.shift_assignments s
    WHERE s.tenant_id = p_tenant_id
      AND s.deleted_at IS NULL
      AND s.shift_date >= make_date(p_year, 1, 1)
      AND s.shift_date < make_date(p_year + 1, 1, 1)
    GROUP BY 1
  ),
  requests AS (
    SELECT
      to_char(m.month_start, 'YYYY-MM') AS month,
      count(DISTINCT er.id)
        FILTER (
          WHERE er.status = 'approved'
            AND er.request_type = 'incapacidad'
        )::int AS approved_incapacities,
      coalesce(sum(
        CASE
          WHEN er.status = 'approved'
           AND er.request_type = 'incapacidad' THEN
            GREATEST(
              0,
              LEAST(
                coalesce(er.end_date, er.start_date),
                (m.month_start + interval '1 month - 1 day')::date
              ) - GREATEST(er.start_date, m.month_start) + 1
            )
          ELSE 0
        END
      ), 0)::int AS approved_incapacity_days,
      coalesce(sum(
        CASE
          WHEN er.status = 'approved'
           AND er.request_type = 'incapacidad'
           AND er.incapacity_origin = 'eps' THEN
            GREATEST(
              0,
              LEAST(
                coalesce(er.end_date, er.start_date),
                (m.month_start + interval '1 month - 1 day')::date
              ) - GREATEST(er.start_date, m.month_start) + 1
            )
          ELSE 0
        END
      ), 0)::int AS common_incapacity_days,
      coalesce(sum(
        CASE
          WHEN er.status = 'approved'
           AND er.request_type = 'incapacidad'
           AND er.incapacity_origin = 'arl' THEN
            GREATEST(
              0,
              LEAST(
                coalesce(er.end_date, er.start_date),
                (m.month_start + interval '1 month - 1 day')::date
              ) - GREATEST(er.start_date, m.month_start) + 1
            )
          ELSE 0
        END
      ), 0)::int AS work_incapacity_days,
      count(DISTINCT er.id)
        FILTER (
          WHERE er.status = 'pending'
            AND er.request_type = 'incapacidad'
        )::int AS pending_incapacities,
      coalesce(sum(
        CASE
          WHEN er.status = 'approved'
           AND er.request_type IN ('licencia', 'permiso') THEN
            GREATEST(
              0,
              LEAST(
                coalesce(er.end_date, er.start_date),
                (m.month_start + interval '1 month - 1 day')::date
              ) - GREATEST(er.start_date, m.month_start) + 1
            )
          ELSE 0
        END
      ), 0)::int AS approved_other_absence_days
    FROM months m
    LEFT JOIN hr.employee_requests er
      ON er.tenant_id = p_tenant_id
     AND er.deleted_at IS NULL
     AND er.request_type IN ('incapacidad', 'licencia', 'permiso')
     AND er.start_date <= (m.month_start + interval '1 month - 1 day')::date
     AND coalesce(er.end_date, er.start_date) >= m.month_start
    GROUP BY 1
  )
  SELECT
    to_char(m.month_start, 'YYYY-MM') AS month,
    coalesce(s.shift_workers, 0) AS shift_workers,
    coalesce(s.scheduled_days, 0) AS scheduled_days,
    coalesce(s.total_hours, 0)::double precision AS total_hours,
    coalesce(s.absences, 0) AS absences,
    coalesce(r.approved_incapacities, 0) AS approved_incapacities,
    coalesce(r.approved_incapacity_days, 0) AS approved_incapacity_days,
    coalesce(r.common_incapacity_days, 0) AS common_incapacity_days,
    coalesce(r.work_incapacity_days, 0) AS work_incapacity_days,
    coalesce(r.pending_incapacities, 0) AS pending_incapacities,
    coalesce(r.approved_other_absence_days, 0) AS approved_other_absence_days
  FROM months m
  LEFT JOIN shifts s ON s.month = to_char(m.month_start, 'YYYY-MM')
  LEFT JOIN requests r ON r.month = to_char(m.month_start, 'YYYY-MM')
  ORDER BY m.month_start;
END;
$$;

CREATE OR REPLACE FUNCTION app.sst_absence_totals(
  p_tenant_id uuid,
  p_year integer
)
RETURNS TABLE (
  approved_incapacities integer,
  approved_incapacity_days integer,
  common_incapacity_days integer,
  work_incapacity_days integer,
  pending_incapacities integer,
  approved_other_absence_days integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id()
     OR NOT app.has_permission('sst.read') THEN
    RAISE EXCEPTION 'No autorizado para consultar el consolidado SST'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    count(DISTINCT er.id)
      FILTER (
        WHERE er.status = 'approved'
          AND er.request_type = 'incapacidad'
      )::int AS approved_incapacities,
    coalesce(sum(
      CASE
        WHEN er.status = 'approved'
         AND er.request_type = 'incapacidad' THEN
          GREATEST(
            0,
            LEAST(
              coalesce(er.end_date, er.start_date),
              make_date(p_year, 12, 31)
            ) - GREATEST(er.start_date, make_date(p_year, 1, 1)) + 1
          )
        ELSE 0
      END
    ), 0)::int AS approved_incapacity_days,
    coalesce(sum(
      CASE
        WHEN er.status = 'approved'
         AND er.request_type = 'incapacidad'
         AND er.incapacity_origin = 'eps' THEN
          GREATEST(
            0,
            LEAST(
              coalesce(er.end_date, er.start_date),
              make_date(p_year, 12, 31)
            ) - GREATEST(er.start_date, make_date(p_year, 1, 1)) + 1
          )
        ELSE 0
      END
    ), 0)::int AS common_incapacity_days,
    coalesce(sum(
      CASE
        WHEN er.status = 'approved'
         AND er.request_type = 'incapacidad'
         AND er.incapacity_origin = 'arl' THEN
          GREATEST(
            0,
            LEAST(
              coalesce(er.end_date, er.start_date),
              make_date(p_year, 12, 31)
            ) - GREATEST(er.start_date, make_date(p_year, 1, 1)) + 1
          )
        ELSE 0
      END
    ), 0)::int AS work_incapacity_days,
    count(DISTINCT er.id)
      FILTER (
        WHERE er.status = 'pending'
          AND er.request_type = 'incapacidad'
      )::int AS pending_incapacities,
    coalesce(sum(
      CASE
        WHEN er.status = 'approved'
         AND er.request_type IN ('licencia', 'permiso') THEN
          GREATEST(
            0,
            LEAST(
              coalesce(er.end_date, er.start_date),
              make_date(p_year, 12, 31)
            ) - GREATEST(er.start_date, make_date(p_year, 1, 1)) + 1
          )
        ELSE 0
      END
    ), 0)::int AS approved_other_absence_days
  FROM hr.employee_requests er
  WHERE er.tenant_id = p_tenant_id
    AND er.deleted_at IS NULL
    AND er.request_type IN ('incapacidad', 'licencia', 'permiso')
    AND er.start_date <= make_date(p_year, 12, 31)
    AND coalesce(er.end_date, er.start_date) >= make_date(p_year, 1, 1);
END;
$$;

CREATE OR REPLACE FUNCTION app.sst_active_worker_count(
  p_tenant_id uuid,
  p_year integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id()
     OR NOT app.has_permission('sst.read') THEN
    RAISE EXCEPTION 'No autorizado para consultar el consolidado SST'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)::int
    INTO v_count
    FROM hr.employees e
   WHERE e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL
     AND e.employment_status NOT IN ('terminated', 'inactive')
     AND (e.hire_date IS NULL OR e.hire_date <= make_date(p_year, 12, 31))
     AND (e.termination_date IS NULL OR e.termination_date >= make_date(p_year, 1, 1));

  RETURN coalesce(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION app.sst_monthly_absence_summary(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.sst_absence_totals(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.sst_active_worker_count(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.sst_monthly_absence_summary(uuid, integer) TO app_backend;
GRANT EXECUTE ON FUNCTION app.sst_absence_totals(uuid, integer) TO app_backend;
GRANT EXECUTE ON FUNCTION app.sst_active_worker_count(uuid, integer) TO app_backend;

COMMIT;
