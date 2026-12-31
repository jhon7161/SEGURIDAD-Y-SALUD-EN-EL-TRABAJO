-- Impide que dos consumidores asignen vigencias distintas a la misma inscripción SVE.
-- Los históricos sin año explícito se siguen resolviendo a partir de sus fechas.
ALTER TABLE sst.management_records
  ADD CONSTRAINT sst_sve_consistent_year
  CHECK (
    record_type <> 'otro' OR nullif(metadata->>'sve_program', '') IS NULL OR (
      (metadata->>'year' IS NULL OR metadata->>'year' ~ '^(20[2-9][0-9]|2100)$') AND
      (metadata->>'sve_year' IS NULL OR metadata->>'sve_year' ~ '^(20[2-9][0-9]|2100)$') AND
      (metadata->>'year' IS NULL OR metadata->>'sve_year' IS NULL OR
       metadata->>'year' = metadata->>'sve_year')
    )
  );
