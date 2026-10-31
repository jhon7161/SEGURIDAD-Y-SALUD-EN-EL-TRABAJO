-- ============================================================================
-- VAMOSTIO · Bloque 1 · 24 · Vencimiento persistente de invitaciones
-- app.accept_invitation marca la invitación como expirada y luego lanza una
-- excepción; el rollback de la transacción revierte también el UPDATE. Este
-- job independiente persiste el estado `expired` sin cambiar el contrato de
-- aceptación (la API sigue devolviendo 410 invitation_expired).
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.expire_invitations()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE core.invitations
     SET status = 'expired',
         updated_at = now()
   WHERE status = 'pending'
     AND expires_at <= now();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

COMMENT ON FUNCTION app.expire_invitations() IS
  'Marca como expired las invitaciones pendientes vencidas. Ejecutado por pg_cron.';

REVOKE ALL ON FUNCTION app.expire_invitations() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vamostio_expire_invitations') THEN
      PERFORM cron.unschedule('vamostio_expire_invitations');
    END IF;

    PERFORM cron.schedule(
      'vamostio_expire_invitations',
      '*/15 * * * *',
      'SELECT app.expire_invitations();'
    );

    RAISE NOTICE 'Job vamostio_expire_invitations programado cada 15 minutos.';
  ELSE
    RAISE NOTICE 'pg_cron no está disponible; las invitaciones vencidas se calculan por expires_at.';
  END IF;
EXCEPTION
  WHEN undefined_table OR undefined_function OR insufficient_privilege THEN
    RAISE NOTICE 'No se pudo programar el job de invitaciones vencidas: %', SQLERRM;
END $$;

COMMIT;
