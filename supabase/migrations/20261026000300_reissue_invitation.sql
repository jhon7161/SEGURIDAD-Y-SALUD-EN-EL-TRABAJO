-- ---------------------------------------------------------------------------
-- Reemisión de una invitación pendiente por el propio usuario
--
-- Permite que un usuario autenticado, que aún no tiene membresía, recupere el
-- enlace de su invitación pendiente. Solo puede reemitir invitaciones dirigidas
-- a su propio correo. El token anterior deja de funcionar.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.reissue_pending_invitation(
  p_user_id       uuid,
  p_invitation_id uuid DEFAULT NULL
)
RETURNS TABLE (
  invitation_id uuid,
  tenant_id     uuid,
  tenant_name   text,
  tenant_slug   text,
  email         text,
  token         text,
  expires_at    timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_email     text;
  v_inv       core.invitations%ROWTYPE;
  v_token     text;
  v_expires   timestamptz;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'invalid_user' USING ERRCODE = '42501';
  END IF;

  SELECT lower(au.email::text)
    INTO v_email
    FROM auth.users au
   WHERE au.id = p_user_id;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'invalid_user' USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_inv
    FROM core.invitations i
   WHERE lower(i.email::text) = lower(v_email::text)
     AND i.status = 'pending'
     AND (p_invitation_id IS NULL OR i.id = p_invitation_id)
   ORDER BY i.created_at DESC
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Token nuevo, seguro para URL (hex) y con la misma vigencia de 7 días.
  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires := now() + interval '7 days';

  UPDATE core.invitations
     SET token_hash = encode(digest(v_token, 'sha256'), 'hex'),
         expires_at = v_expires,
         updated_at = now()
   WHERE id = v_inv.id;

  RETURN QUERY
    SELECT v_inv.id, t.id, t.display_name, t.slug, v_inv.email::text,
           v_token, v_expires
      FROM core.tenants t
     WHERE t.id = v_inv.tenant_id;
END $$;

GRANT EXECUTE ON FUNCTION app.reissue_pending_invitation(uuid, uuid) TO app_backend;

COMMENT ON FUNCTION app.reissue_pending_invitation(uuid, uuid) IS
  'Reemite una invitación pendiente para el correo del usuario autenticado.';
