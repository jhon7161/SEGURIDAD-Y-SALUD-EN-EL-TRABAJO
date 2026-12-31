-- El SVE mantiene una inscripción por empresa, trabajador, programa y vigencia.
-- Las fechas posteriores de seguimiento no deben duplicar la inscripción.
CREATE UNIQUE INDEX uq_sst_sve_enrollment
  ON sst.management_records (
    tenant_id,
    (metadata->>'sve_program'),
    (lower(coalesce(nullif(metadata->>'employee_id',''),responsible_employee_id::text))),
    (COALESCE(
      CASE WHEN (metadata->>'year') ~ '^(20[2-9][0-9]|2100)$' THEN (metadata->>'year')::int
           WHEN (metadata->>'sve_year') ~ '^(20[2-9][0-9]|2100)$' THEN (metadata->>'sve_year')::int END,
      EXTRACT(YEAR FROM COALESCE(
        CASE WHEN metadata->>'sve'='true' OR nullif(metadata->>'sve_program','') IS NOT NULL
          THEN start_date END,
        due_date, start_date, (created_at AT TIME ZONE 'America/Bogota')::date))::int
    ))
  )
  WHERE record_type = 'otro' AND deleted_at IS NULL
    AND nullif(metadata->>'sve_program','') IS NOT NULL;
