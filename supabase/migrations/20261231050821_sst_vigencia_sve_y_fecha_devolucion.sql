-- Las fechas de control de SVE no trasladan la inscripción a otro ciclo.
-- Conserva los registros históricos. Solo fija el año en altas y reprogramaciones.
CREATE OR REPLACE FUNCTION app.sst_new_management_year()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
DECLARE
  source_row sst.management_records%ROWTYPE;
  origin_year integer;
BEGIN
  IF nullif(NEW.metadata->>'year','') IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    source_row := OLD;
  ELSE
    source_row := NEW;
  END IF;
  origin_year := coalesce(
    CASE WHEN source_row.metadata->>'year' ~ '^(20[2-9][0-9]|2100)$'
           THEN (source_row.metadata->>'year')::int
         WHEN source_row.metadata->>'sve_year' ~ '^(20[2-9][0-9]|2100)$'
           THEN (source_row.metadata->>'sve_year')::int END,
    extract(year FROM coalesce(
      CASE WHEN source_row.metadata->>'sve'='true'
        OR nullif(source_row.metadata->>'sve_program','') IS NOT NULL
        THEN source_row.start_date END,
      source_row.due_date, source_row.start_date,
      (source_row.created_at AT TIME ZONE 'America/Bogota')::date
    ))::int
  );
  NEW.metadata := coalesce(NEW.metadata, '{}'::jsonb) || jsonb_build_object('year',origin_year);
  RETURN NEW;
END;
$function$;

CREATE TRIGGER sst_preserve_management_year
  BEFORE UPDATE OF due_date, start_date, metadata ON sst.management_records
  FOR EACH ROW WHEN (
    nullif(NEW.metadata->>'year','') IS NULL AND (
      OLD.start_date IS DISTINCT FROM NEW.start_date OR
      OLD.due_date IS DISTINCT FROM NEW.due_date OR
      OLD.metadata->>'year' IS DISTINCT FROM NEW.metadata->>'year' OR
      OLD.metadata->>'sve_year' IS DISTINCT FROM NEW.metadata->>'sve_year'
    )
  )
  EXECUTE FUNCTION app.sst_new_management_year();

-- El alta sin fecha coincide con la fecha de la interfaz y de la API.
ALTER TABLE sst.epp_returns ALTER COLUMN returned_at
  SET DEFAULT ((now() AT TIME ZONE 'America/Bogota')::date);
