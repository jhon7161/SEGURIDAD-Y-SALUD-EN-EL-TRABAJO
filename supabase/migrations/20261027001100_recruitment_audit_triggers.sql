-- Auditoría de cambios en tablas de reclutamiento y planta de personal.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'hr.job_requisitions',
    'hr.vacancies',
    'hr.candidates',
    'hr.applications',
    'hr.selection_stages',
    'hr.selection_decisions',
    'core.area_position_needs'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgname = 'trg_' || replace(t, '.', '_') || '_audit'
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %s
         FOR EACH ROW EXECUTE FUNCTION app.audit_row_change()',
        'trg_' || replace(t, '.', '_') || '_audit', t
      );
    END IF;
  END LOOP;
END $$;
