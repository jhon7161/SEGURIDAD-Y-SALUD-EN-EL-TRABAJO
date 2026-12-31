-- El evento AT/EL pertenece al año del suceso, aunque la investigación venza después.
-- No reescribe los expedientes históricos. El prefijo atel ordena este disparador
-- antes de sst_new_management_year y sst_preserve_management_year.
CREATE OR REPLACE FUNCTION app.sst_atel_event_year()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
DECLARE
  event_year integer := extract(year FROM NEW.start_date)::int;
BEGIN
  IF event_year NOT BETWEEN 2020 AND 2100 THEN
    RAISE EXCEPTION 'Vigencia de evento AT/EL inválida' USING ERRCODE = '23514';
  END IF;
  NEW.metadata := coalesce(NEW.metadata, '{}'::jsonb) || jsonb_build_object('year', event_year);
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION app.sst_atel_event_year() FROM PUBLIC, anon, authenticated, app_backend;

CREATE TRIGGER atel_event_year
BEFORE INSERT OR UPDATE OF start_date, record_type, metadata, due_date ON sst.management_records
FOR EACH ROW WHEN (NEW.record_type = 'atel' AND NEW.start_date IS NOT NULL)
EXECUTE FUNCTION app.sst_atel_event_year();
