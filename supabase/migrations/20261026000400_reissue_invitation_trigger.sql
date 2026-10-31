-- ---------------------------------------------------------------------------
-- Permitir la reemisión de token por el propio invitado
--
-- La reemisión solo cambia token_hash, expires_at y updated_at. No debe
-- revalidar los permisos del invitador original (el invitado suele tener solo
-- el rol employee). Sí se conservan las validaciones de identidad y vigencia.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.validate_invitation()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role_tenant    uuid;
  v_role_scope     app.role_scope;
  v_role_code      text;
  v_role_is_system boolean;
BEGIN
  SELECT r.tenant_id, r.scope, r.code, r.is_system
    INTO v_role_tenant, v_role_scope, v_role_code, v_role_is_system
    FROM core.roles r
   WHERE r.id = NEW.role_id
     AND r.deleted_at IS NULL;

  IF v_role_scope IS NULL THEN
    RAISE EXCEPTION 'El rol no existe o está eliminado' USING ERRCODE = '23503';
  END IF;

  IF v_role_tenant IS NOT NULL AND v_role_tenant <> NEW.tenant_id THEN
    RAISE EXCEPTION 'El rol no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF v_role_scope = 'site' AND NEW.site_id IS NULL THEN
    RAISE EXCEPTION 'Una invitación con rol de sede requiere site_id' USING ERRCODE = '23514';
  END IF;

  IF v_role_scope = 'tenant' AND NEW.site_id IS NOT NULL THEN
    RAISE EXCEPTION 'Una invitación con rol de empresa no puede tener site_id' USING ERRCODE = '23514';
  END IF;

  IF NEW.site_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.sites s
    WHERE s.id = NEW.site_id
      AND s.tenant_id = NEW.tenant_id
      AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'La sede no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  -- La aceptación la ejecuta app.accept_invitation. Solo puede cambiar el
  -- estado y las marcas de aceptación; no puede alterar la identidad del rol.
  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.role_id IS DISTINCT FROM OLD.role_id
       OR NEW.site_id IS DISTINCT FROM OLD.site_id
       OR NEW.token_hash IS DISTINCT FROM OLD.token_hash
       OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
    THEN
      RAISE EXCEPTION 'La aceptación no puede modificar los datos de la invitación'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- Reemisión de token por el propio invitado (app.reissue_pending_invitation).
  -- La identidad de la invitación no cambia; solo el token y su vigencia.
  IF TG_OP = 'UPDATE'
     AND NEW.tenant_id IS NOT DISTINCT FROM OLD.tenant_id
     AND NEW.email IS NOT DISTINCT FROM OLD.email
     AND NEW.role_id IS NOT DISTINCT FROM OLD.role_id
     AND NEW.site_id IS NOT DISTINCT FROM OLD.site_id
     AND NEW.full_name IS NOT DISTINCT FROM OLD.full_name
     AND NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.token_hash IS DISTINCT FROM OLD.token_hash
     AND NEW.expires_at IS DISTINCT FROM OLD.expires_at
  THEN
    IF NEW.status = 'pending' AND NEW.expires_at <= now() THEN
      RAISE EXCEPTION 'La invitación debe expirar en el futuro' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status = 'pending' THEN
    IF NEW.expires_at <= now() THEN
      RAISE EXCEPTION 'La invitación debe expirar en el futuro' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1 FROM core.memberships m
      WHERE m.tenant_id = NEW.tenant_id
        AND m.email = NEW.email
        AND m.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Ya existe un colaborador con ese correo en la empresa'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  IF NEW.invited_by IS NULL THEN
    NEW.invited_by := app.current_user_id();
  END IF;

  IF NOT app.is_platform_admin() AND NOT app.is_company_admin() THEN
    IF v_role_scope <> 'site' THEN
      RAISE EXCEPTION 'Solo un administrador de empresa puede invitar roles de empresa'
        USING ERRCODE = '42501';
    END IF;

    IF v_role_code IN ('company_admin', 'national_hr_manager', 'national_sst_coordinator', 'auditor') THEN
      RAISE EXCEPTION 'No tiene permiso para invitar con el rol %', v_role_code
        USING ERRCODE = '42501';
    END IF;

    IF NEW.site_id IS NULL OR NOT app.is_site_accessible(NEW.site_id) THEN
      RAISE EXCEPTION 'No tiene acceso a la sede indicada' USING ERRCODE = '42501';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM core.role_permissions rp
      WHERE rp.role_id = NEW.role_id
        AND NOT (rp.permission_code = ANY (app.current_permissions()))
    ) THEN
      RAISE EXCEPTION 'No puede invitar con un rol que tenga permisos que usted no tiene'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
