-- ============================================================================
-- VAMOSTIO · Bloque 1 · 16 · Recalculo programado de trabajadores activos
-- El recálculo principal ocurre por trigger al cambiar contratos; este job
-- corrige vencimientos de contratos y mantiene el worker_count al día.
-- ============================================================================
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     AND NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    CREATE EXTENSION pg_cron;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron no se pudo instalar: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vamostio_refresh_worker_counts') THEN
      PERFORM cron.unschedule('vamostio_refresh_worker_counts');
    END IF;

    PERFORM cron.schedule(
      'vamostio_refresh_worker_counts',
      '0 5 * * *',
      'SELECT app.refresh_all_worker_counts();'
    );

    RAISE NOTICE 'Job vamostio_refresh_worker_counts programado a las 05:00 UTC.';
  ELSE
    RAISE NOTICE 'pg_cron no está disponible; el worker_count se mantiene por triggers.';
  END IF;
EXCEPTION
  WHEN undefined_table OR undefined_function OR insufficient_privilege THEN
    RAISE NOTICE 'No se pudo programar el job de worker_count: %', SQLERRM;
END $$;

COMMIT;
