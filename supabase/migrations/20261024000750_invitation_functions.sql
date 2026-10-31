-- ============================================================================
-- VAMOSTIO · Bloque 1 · 07b · Aceptación de invitaciones
-- El backend valida el JWT y llama esta función con el usuario autenticado.
-- La función es SECURITY DEFINER y solo se otorga a app_backend.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.set_user_context(
  p_user_id    uuid,
  p_request_id text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id es obligatorio' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.current_tenant_id', '', true);
  PERFORM set_config('app.current_user_id', p_user_id::text, true);
  PERFORM set_config('app.current_membership_id', '', true);
  PERFORM set_config('app.current_site_ids', '', true);
  PERFORM set_config('app.current_permissions', '', true);
  PERFORM set_config('app.request_id', COALESCE(p_request_id, ''), true);
END;
$$;

CREATE OR REPLACE FUNCTION app.accept_invitation(
  p_invitation_id uuid,
  p_token         text,
  p_user_id       uuid
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_inv              core.invitations%ROWTYPE;
  v_email            text;
  v_membership_id    uuid;
  v_existing_user_id uuid;
  v_role_code        text;
  v_is_owner         boolean;
BEGIN
  IF p_invitation_id IS NULL OR p_user_id IS NULL OR p_token IS NULL OR length(p_token) < 16 THEN
    RAISE EXCEPTION 'invalid_invitation' USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_inv
    FROM core.invitations i
   WHERE i.id = p_invitation_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_invitation' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.token_hash <> encode(digest(p_token, 'sha256'), 'hex') THEN
    RAISE EXCEPTION 'invalid_invitation_token' USING ERRCODE = '42501';
  END IF;

  IF v_inv.status = 'revoked' THEN
    RAISE EXCEPTION 'invitation_revoked' USING ERRCODE = '42501';
  END IF;

  IF v_inv.status = 'expired' OR (v_inv.status = 'pending' AND v_inv.expires_at <= now()) THEN
    UPDATE core.invitations
       SET status = 'expired', updated_at = now()
     WHERE id = v_inv.id AND status = 'pending';
    RAISE EXCEPTION 'invitation_expired' USING ERRCODE = 'P0001';
  END IF;

  SELECT lower(au.email::text)
    INTO v_email
    FROM auth.users au
   WHERE au.id = p_user_id;

  IF v_email IS NULL OR v_email <> lower(v_inv.email::text) THEN
    RAISE EXCEPTION 'invitation_email_mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT m.id, m.user_id
    INTO v_membership_id, v_existing_user_id
    FROM core.memberships m
   WHERE m.tenant_id = v_inv.tenant_id
     AND m.deleted_at IS NULL
     AND (m.user_id = p_user_id OR m.email = v_inv.email)
   LIMIT 1;

  IF v_membership_id IS NOT NULL THEN
    IF v_existing_user_id <> p_user_id THEN
      RAISE EXCEPTION 'email_already_member' USING ERRCODE = '23505';
    END IF;

    IF v_inv.status = 'pending' THEN
      UPDATE core.invitations
         SET status = 'accepted', accepted_at = COALESCE(accepted_at, now()), updated_at = now()
       WHERE id = v_inv.id;
    END IF;

    RETURN v_membership_id;
  END IF;

  SELECT r.code
    INTO v_role_code
    FROM core.roles r
   WHERE r.id = v_inv.role_id
     AND r.deleted_at IS NULL;

  IF v_role_code IS NULL THEN
    RAISE EXCEPTION 'invalid_invitation_role' USING ERRCODE = '23503';
  END IF;

  v_is_owner := v_role_code = 'company_admin'
    AND NOT EXISTS (
      SELECT 1 FROM core.memberships m
      WHERE m.tenant_id = v_inv.tenant_id
        AND m.is_owner
        AND m.deleted_at IS NULL
    );

  -- La aceptación es una operación de confianza del backend; habilita la
  -- creación del primer propietario sin abrir esa posibilidad a la empresa.
  PERFORM set_config('app.current_user_id', p_user_id::text, true);
  PERFORM set_config('app.current_tenant_id', v_inv.tenant_id::text, true);
  PERFORM set_config('app.current_membership_id', '', true);
  PERFORM set_config('app.current_site_ids', '', true);
  PERFORM set_config('app.current_permissions', '', true);
  PERFORM set_config('app.system_update', 'true', true);

  INSERT INTO core.memberships (
    tenant_id, user_id, email, full_name, status, is_owner,
    invited_at, activated_at, created_by
  ) VALUES (
    v_inv.tenant_id, p_user_id, v_inv.email, v_inv.full_name, 'active', v_is_owner,
    v_inv.created_at, now(), v_inv.invited_by
  )
  RETURNING id INTO v_membership_id;

  INSERT INTO core.membership_roles (
    tenant_id, membership_id, role_id, site_id, created_by
  ) VALUES (
    v_inv.tenant_id, v_membership_id, v_inv.role_id, v_inv.site_id, v_inv.invited_by
  );

  UPDATE core.invitations
     SET status = 'accepted', accepted_at = now(), updated_at = now()
   WHERE id = v_inv.id;

  PERFORM set_config('app.system_update', '', true);

  RETURN v_membership_id;
END;
$$;

COMMIT;
