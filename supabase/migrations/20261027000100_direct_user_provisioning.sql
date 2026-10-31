-- ---------------------------------------------------------------------------
-- Alta directa de usuarios (sin invitaciones por enlace)
--
-- El superadmin crea el administrador de cada empresa y el administrador crea
-- los usuarios y colaboradores de su empresa, con contraseña definida por
-- ellos. El usuario de Auth lo crea la API (service role); esta función crea
-- la membresía, asigna el rol y vincula la ficha del colaborador.
-- ---------------------------------------------------------------------------

-- 1) validate_membership_role acepta el alta de confianza hecha por
--    app.provision_user_membership (bandera local app.system_update), igual
--    que protect_membership_columns. Las validaciones de integridad se
--    mantienen siempre.
CREATE OR REPLACE FUNCTION app.validate_membership_role()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_membership_tenant uuid;
  v_membership_email  extensions.citext;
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

  -- Alta de confianza: la autorización ya la validó
  -- app.provision_user_membership antes de activar la bandera.
  IF current_setting('app.system_update', true) = 'true' THEN
    RETURN NEW;
  END IF;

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

-- 2) Alta de membresía con rol. Autoriza según quién llama:
--    * company_admin (y roles nacionales/auditor): solo el superadmin.
--    * Otros roles: superadmin, administrador de empresa, o un gestor con
--      membership.invite sobre una sede accesible y sin escalar permisos.
CREATE OR REPLACE FUNCTION app.provision_user_membership(
  p_tenant_id   uuid,
  p_user_id     uuid,
  p_full_name   text,
  p_role_id     uuid,
  p_site_id     uuid DEFAULT NULL,
  p_employee_id uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_email          text;
  v_role_code      text;
  v_role_scope     app.role_scope;
  v_role_tenant    uuid;
  v_membership_id  uuid;
  v_is_platform    boolean := app.is_platform_admin();
  v_is_owner       boolean := false;
  v_site_id        uuid := p_site_id;
BEGIN
  IF p_tenant_id IS NULL OR p_user_id IS NULL OR p_role_id IS NULL THEN
    RAISE EXCEPTION 'Datos incompletos para crear el usuario' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.tenants t
    WHERE t.id = p_tenant_id AND t.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Empresa no encontrada' USING ERRCODE = 'P0002';
  END IF;

  SELECT lower(au.email::text) INTO v_email
    FROM auth.users au
   WHERE au.id = p_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'invalid_user' USING ERRCODE = '42501';
  END IF;

  SELECT r.code, r.scope, r.tenant_id
    INTO v_role_code, v_role_scope, v_role_tenant
    FROM core.roles r
   WHERE r.id = p_role_id
     AND r.deleted_at IS NULL;
  IF v_role_code IS NULL THEN
    RAISE EXCEPTION 'El rol no existe o está eliminado' USING ERRCODE = '23503';
  END IF;
  IF v_role_tenant IS NOT NULL AND v_role_tenant <> p_tenant_id THEN
    RAISE EXCEPTION 'El rol no pertenece a la empresa' USING ERRCODE = '42501';
  END IF;

  IF v_role_scope = 'tenant' THEN
    v_site_id := NULL;
  ELSIF v_site_id IS NULL THEN
    RAISE EXCEPTION 'Selecciona la sede del usuario' USING ERRCODE = '23514';
  END IF;

  -- Autorización.
  IF v_role_code IN ('company_admin', 'national_hr_manager',
                     'national_sst_coordinator', 'auditor') THEN
    IF NOT v_is_platform THEN
      RAISE EXCEPTION 'Solo el superadministrador puede asignar el rol %', v_role_code
        USING ERRCODE = '42501';
    END IF;
  ELSIF NOT v_is_platform THEN
    IF app.current_tenant_id() IS DISTINCT FROM p_tenant_id THEN
      RAISE EXCEPTION 'No autorizado para esta empresa' USING ERRCODE = '42501';
    END IF;
    IF NOT app.tenant_write_allowed(p_tenant_id) THEN
      RAISE EXCEPTION 'La empresa está en modo de solo lectura' USING ERRCODE = '42501';
    END IF;
    IF NOT app.is_company_admin() THEN
      IF NOT app.has_permission('membership.invite') THEN
        RAISE EXCEPTION 'No tienes permiso para crear usuarios' USING ERRCODE = '42501';
      END IF;
      IF v_role_scope <> 'site'
         OR v_site_id IS NULL
         OR NOT app.is_site_accessible(v_site_id) THEN
        RAISE EXCEPTION 'No tiene acceso a la sede indicada' USING ERRCODE = '42501';
      END IF;
      IF EXISTS (
        SELECT 1 FROM core.role_permissions rp
        WHERE rp.role_id = p_role_id
          AND NOT (rp.permission_code = ANY (app.current_permissions()))
      ) THEN
        RAISE EXCEPTION 'No puede asignar un rol con permisos que usted no tiene'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF p_employee_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM hr.employees e
    WHERE e.id = p_employee_id
      AND e.tenant_id = p_tenant_id
      AND e.deleted_at IS NULL
      AND (e.user_id IS NULL OR e.user_id = p_user_id)
  ) THEN
    RAISE EXCEPTION 'El colaborador no existe o ya tiene otro usuario' USING ERRCODE = '42501';
  END IF;

  IF v_role_code = 'company_admin' THEN
    v_is_owner := NOT EXISTS (
      SELECT 1 FROM core.memberships m
      WHERE m.tenant_id = p_tenant_id AND m.is_owner AND m.deleted_at IS NULL
    );
  END IF;

  PERFORM set_config('app.system_update', 'true', true);

  SELECT m.id INTO v_membership_id
    FROM core.memberships m
   WHERE m.tenant_id = p_tenant_id
     AND m.deleted_at IS NULL
     AND (m.user_id = p_user_id OR lower(m.email::text) = v_email)
   LIMIT 1;

  IF v_membership_id IS NULL THEN
    INSERT INTO core.memberships (
      tenant_id, user_id, email, full_name, status, is_owner,
      activated_at, created_by, updated_by
    ) VALUES (
      p_tenant_id, p_user_id, v_email,
      COALESCE(NULLIF(btrim(p_full_name), ''), v_email),
      'active', v_is_owner, now(),
      app.current_user_id(), app.current_user_id()
    )
    RETURNING id INTO v_membership_id;
  ELSE
    IF EXISTS (
      SELECT 1 FROM core.memberships m
      WHERE m.id = v_membership_id AND m.user_id <> p_user_id
    ) THEN
      PERFORM set_config('app.system_update', '', true);
      RAISE EXCEPTION 'email_already_member' USING ERRCODE = '23505';
    END IF;
    UPDATE core.memberships
       SET status = 'active',
           activated_at = COALESCE(activated_at, now()),
           full_name = COALESCE(NULLIF(btrim(p_full_name), ''), full_name),
           updated_at = now()
     WHERE id = v_membership_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.membership_roles mr
    WHERE mr.membership_id = v_membership_id
      AND mr.role_id = p_role_id
      AND mr.site_id IS NOT DISTINCT FROM v_site_id
  ) THEN
    INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id, created_by)
    VALUES (p_tenant_id, v_membership_id, p_role_id, v_site_id, app.current_user_id());
  END IF;

  IF p_employee_id IS NOT NULL THEN
    UPDATE hr.employees
       SET user_id = p_user_id, updated_at = now()
     WHERE id = p_employee_id;
  END IF;

  -- Las invitaciones pendientes de ese correo dejan de tener sentido.
  UPDATE core.invitations
     SET status = 'revoked', updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND lower(email::text) = v_email
     AND status = 'pending';

  PERFORM set_config('app.system_update', '', true);
  RETURN v_membership_id;
END $$;

GRANT EXECUTE ON FUNCTION app.provision_user_membership(uuid, uuid, text, uuid, uuid, uuid) TO app_backend;

-- 3) La función anterior para colaboradores pasa a usar la nueva.
CREATE OR REPLACE FUNCTION app.provision_employee_membership(
  p_tenant_id   uuid,
  p_user_id     uuid,
  p_employee_id uuid
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_employee hr.employees%ROWTYPE;
  v_role_id  uuid;
BEGIN
  SELECT * INTO v_employee
    FROM hr.employees e
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'employee_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT id INTO v_role_id
    FROM core.roles
   WHERE tenant_id IS NULL AND code = 'employee' AND deleted_at IS NULL;

  RETURN app.provision_user_membership(
    p_tenant_id,
    p_user_id,
    btrim(v_employee.first_name || ' ' || COALESCE(v_employee.last_name, '')),
    v_role_id,
    v_employee.site_id,
    p_employee_id
  );
END $$;

GRANT EXECUTE ON FUNCTION app.provision_employee_membership(uuid, uuid, uuid) TO app_backend;
