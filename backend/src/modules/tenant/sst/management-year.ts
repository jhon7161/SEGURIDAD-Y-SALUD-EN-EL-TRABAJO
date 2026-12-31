// Alias r en las consultas de registros del mapa y de autoevaluación.
export const managementYearSql = `COALESCE(
  CASE WHEN (r.metadata->>'year') ~ '^(20[2-9][0-9]|2100)$' THEN (r.metadata->>'year')::int
       WHEN (r.metadata->>'sve_year') ~ '^(20[2-9][0-9]|2100)$' THEN (r.metadata->>'sve_year')::int END,
  EXTRACT(YEAR FROM COALESCE(
    CASE WHEN r.metadata->>'sve'='true' OR nullif(r.metadata->>'sve_program','') IS NOT NULL
      THEN r.start_date END,
    r.due_date, r.start_date, (r.created_at AT TIME ZONE 'America/Bogota')::date))::int
)`;
