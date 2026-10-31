-- ---------------------------------------------------------------------------
-- Administración de cuentas de colaboradores desde la empresa
--
-- El administrador puede crear la cuenta del colaborador (usuario de Auth +
-- membresía + vínculo con la ficha) y activar usuarios existentes, sin
-- depender exclusivamente del enlace de invitación por correo.
-- ---------------------------------------------------------------------------

-- Busca el usuario de Auth por correo (SERVICE_DEFINER: la empresa no tiene
-- acceso directo al esquema auth).
CREATE OR REPLACE FUNCTION app.auth_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id
    FROM auth.users
   WHERE lower(email::text) = lower(p_email)
   ORDER BY created_at
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION app.auth_user_id_by_email(text) TO app_backend;

-- Provisiona la membresía de colaborador para un usuario de Auth ya creado.
-- Es idempotente: si la membresía o el rol ya existen, no se duplican.
-- La operación se autoriza en el servicio de la API (permisos de empresa);
-- esta función solo ejecuta los cambios como dueña del esquema.
CREATE OR REPLACE FUNCTION app.provision_employee_membership(
  p_tenant_id   uuid,
  p_user_id     uuid,
  p_employee_id uuid
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_employee     hr.employees%ROWTYPE;
  v_email        text;
  v_role_id      uuid;
  v_membership_id uuid;
  v_inv_id       uuid;
BEGIN
  SELECT *
    INTO v_employee
    FROM hr.employees e
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'employee_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_employee.email IS NULL THEN
    RAISE EXCEPTION 'employee_email_missing' USING ERRCODE = '23514';
  END IF;

  SELECT lower(email::text)
    INTO v_email
    FROM auth.users
   WHERE id = p_user_id;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'invalid_user' USING ERRCODE = '42501';
  END IF;

  IF v_email <> lower(v_employee.email::text) THEN
    RAISE EXCEPTION 'invitation_email_mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT id
    INTO v_role_id
    FROM core.roles
   WHERE tenant_id IS NULL
     AND code = 'employee'
     AND deleted_at IS NULL;

  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'employee_role_missing' USING ERRCODE = 'P0002';
  END IF;

  -- Invitación que autoriza la asignación del rol ante el trigger
  -- validate_membership_role. Se reutiliza la pendiente si existe.
  SELECT i.id
    INTO v_inv_id
    FROM core.invitations i
   WHERE i.tenant_id = p_tenant_id
     AND lower(i.email::text) = lower(v_employee.email::text)
     AND i.status = 'pending'
   LIMIT 1
   FOR UPDATE;

  IF v_inv_id IS NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM core.memberships m
      WHERE m.tenant_id = p_tenant_id
        AND m.email = v_employee.email
        AND m.deleted_at IS NULL
    ) THEN
      INSERT INTO core.invitations
        (tenant_id, email, full_name, role_id, site_id, token_hash, status,
         expires_at)
      VALUES (
        p_tenant_id,
        v_employee.email,
        btrim(v_employee.first_name || ' ' || COALESCE(v_employee.last_name, '')),
        v_role_id,
        v_employee.site_id,
        encode(digest(gen_random_bytes(32), 'sha256'), 'hex'),
        'pending',
        now() + interval '7 days'
      )
      RETURNING id INTO v_inv_id;
    END IF;
  ELSE
    UPDATE core.invitations
       SET role_id = v_role_id,
           site_id = v_employee.site_id,
           updated_at = now()
     WHERE id = v_inv_id;
  END IF;

  -- Membresía (activa) del usuario en la empresa.
  SELECT id
    INTO v_membership_id
    FROM core.memberships m
   WHERE m.tenant_id = p_tenant_id
     AND m.user_id = p_user_id
     AND m.deleted_at IS NULL;

  IF v_membership_id IS NULL THEN
    INSERT INTO core.memberships (tenant_id, user_id, email, status, is_owner)
    VALUES (p_tenant_id, p_user_id, v_employee.email, 'active', false)
    RETURNING id INTO v_membership_id;
  ELSE
    UPDATE core.memberships
       SET status = 'active', updated_at = now()
     WHERE id = v_membership_id;
  END IF;

  -- Rol de colaborador con la sede del colaborador.
  IF NOT EXISTS (
    SELECT 1
    FROM core.membership_roles mr
    WHERE mr.membership_id = v_membership_id
      AND mr.role_id = v_role_id
  ) THEN
    INSERT INTO core.membership_roles (membership_id, role_id, site_id)
    VALUES (v_membership_id, v_role_id, v_employee.site_id);
  END IF;

  -- Vincula la ficha del colaborador con el usuario.
  UPDATE hr.employees
     SET user_id = p_user_id,
         updated_at = now()
   WHERE id = p_employee_id;

  -- Cierra la invitación pendiente de ese correo en la empresa.
  UPDATE core.invitations
     SET status = 'accepted',
         accepted_at = COALESCE(accepted_at, now()),
         updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND lower(email::text) = lower(v_employee.email::text)
     AND status = 'pending';

  RETURN v_membership_id;
END $$;

GRANT EXECUTE ON FUNCTION app.provision_employee_membership(uuid, uuid, uuid) TO app_backend;

COMMENT ON FUNCTION app.auth_user_id_by_email(text) IS
  'Resuelve el usuario de Auth por correo para las acciones administrativas de la empresa.';
COMMENT ON FUNCTION app.provision_employee_membership(uuid, uuid, uuid) IS
  'Crea o activa la membresía de colaborador de un usuario de Auth y vincula su ficha.';
