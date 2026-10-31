-- ============================================================================
-- VAMOSTIO · Bloque 1 · 31 · Corrige search_path de validate_membership_role
-- La migración 29 movió `citext` de `public` a `extensions`. Esta función
-- declara `v_membership_email citext` y tenía `SET search_path = public, pg_temp`,
-- por lo que dejó de compilar y bloqueó la asignación de roles a miembros.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.validate_membership_role()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = extensions, public, pg_temp
AS $$
DECLARE
  v_membership_tenant uuid;
  v_membership_email  citext;
  v_role_tenant       uuid;
  v_role_scope        app.role_scope;
  v_role_code         text;
  v_role_is_system    boolean;
BEGIN
  SELECT m.tenant_id, m.email
    INTO v_membership_tenant, v_membership_email
    FROM core.memberships m
   WHERE m.id = NEW.membership_id
     AND m.deleted_at IS NULL;

  SELECT r.tenant_id, r.scope, r.code, r.is_system
    INTO v_role_tenant, v_role_scope, v_role_code, v_role_is_system
    FROM core.roles r
   WHERE r.id = NEW.role_id
     AND r.deleted_at IS NULL;

  IF v_membership_tenant IS NULL THEN
    RAISE EXCEPTION 'La membresía no existe o está eliminada' USING ERRCODE = '23503';
  END IF;

  IF v_role_scope IS NULL THEN
    RAISE EXCEPTION 'El rol no existe o está eliminado' USING ERRCODE = '23503';
  END IF;

  IF v_membership_tenant <> NEW.tenant_id THEN
    RAISE EXCEPTION 'La membresía no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF v_role_tenant IS NOT NULL AND v_role_tenant <> NEW.tenant_id THEN
    RAISE EXCEPTION 'El rol no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF v_role_scope = 'site' AND NEW.site_id IS NULL THEN
    RAISE EXCEPTION 'Un rol de sede requiere site_id' USING ERRCODE = '23514';
  END IF;

  IF v_role_scope = 'tenant' AND NEW.site_id IS NOT NULL THEN
    RAISE EXCEPTION 'Un rol de empresa no puede tener site_id' USING ERRCODE = '23514';
  END IF;

  IF NEW.site_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.sites s
    WHERE s.id = NEW.site_id
      AND s.tenant_id = NEW.tenant_id
      AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'La sede no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  -- Una invitación válida autoriza la asignación inicial, incluso si el
  -- invitado todavía no es company_admin (caso del primer administrador).
  IF EXISTS (
    SELECT 1
    FROM core.invitations i
    WHERE i.tenant_id = NEW.tenant_id
      AND i.email = v_membership_email
      AND i.role_id = NEW.role_id
      AND i.site_id IS NOT DISTINCT FROM NEW.site_id
      AND i.status IN ('pending', 'accepted')
  ) THEN
    RETURN NEW;
  END IF;

  -- Los roles directivos, nacionales y de auditoría solo los asigna la
  -- plataforma. La invitación válida ya retornó arriba (primer admin).
  IF NOT app.is_platform_admin()
     AND v_role_code IN ('company_admin', 'national_hr_manager',
                         'national_sst_coordinator', 'auditor') THEN
    RAISE EXCEPTION 'Solo el superadministrador puede asignar el rol %', v_role_code
      USING ERRCODE = '42501';
  END IF;

  IF NOT app.is_platform_admin() AND NOT app.is_company_admin() THEN
    IF v_role_scope <> 'site' THEN
      RAISE EXCEPTION 'Solo un administrador de empresa puede asignar roles de empresa'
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
      RAISE EXCEPTION 'No puede asignar un rol con permisos que usted no tiene'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMIT;
