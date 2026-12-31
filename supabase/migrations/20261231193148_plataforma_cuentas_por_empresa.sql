-- Los listados de plataforma no deben obtener acceso general a las membresías
-- protegidas por RLS. Solo se admiten los dos roles gestionados en ese panel.
CREATE FUNCTION app.platform_tenant_accounts(p_tenant_id uuid, p_role text)
RETURNS TABLE (
  user_id uuid, email text, full_name text, status text,
  is_owner boolean, created_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF app.current_user_id() IS NULL
     OR app.current_tenant_id() IS NOT NULL
     OR NOT app.is_platform_admin() THEN
    RAISE EXCEPTION 'Se requiere un administrador de plataforma activo'
      USING ERRCODE = '42501';
  END IF;
  IF p_tenant_id IS NULL OR p_role IS NULL OR p_role NOT IN ('company_admin', 'auditor') THEN
    RAISE EXCEPTION 'Empresa o rol de plataforma inválido' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
    SELECT m.user_id, m.email::text, m.full_name::text, m.status::text,
           m.is_owner, m.created_at
      FROM core.memberships m
      JOIN core.tenants t ON t.id = m.tenant_id AND t.deleted_at IS NULL
     WHERE m.tenant_id = p_tenant_id
       AND m.deleted_at IS NULL
       AND EXISTS (
         SELECT 1
           FROM core.membership_roles mr
           JOIN core.roles r ON r.id = mr.role_id
          WHERE mr.tenant_id = m.tenant_id AND mr.membership_id = m.id
            AND r.tenant_id IS NULL AND r.is_system AND r.deleted_at IS NULL
            AND r.code = p_role
       );
END;
$function$;
REVOKE ALL ON FUNCTION app.platform_tenant_accounts(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION app.platform_tenant_accounts(uuid, text) TO app_backend;
