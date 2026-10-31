-- ============================================================================
-- VAMOSTIO · Bloque 1 · 17 · Corrección: pgcrypto vive en extensions
-- La función de aceptación de invitaciones necesita resolver digest().
-- ============================================================================
BEGIN;

ALTER FUNCTION app.accept_invitation(uuid, text, uuid)
  SET search_path = public, extensions, pg_temp;

COMMIT;
