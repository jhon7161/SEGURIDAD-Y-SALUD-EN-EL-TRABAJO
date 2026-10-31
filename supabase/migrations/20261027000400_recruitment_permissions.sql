-- Asignar permisos de reclutamiento a roles del sistema.
-- Se establece el contexto de platform admin para que el trigger
-- app.validate_role_permissions() permita la modificación.

DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id INTO v_admin_id FROM core.platform_admins WHERE status = 'active' LIMIT 1;
  PERFORM set_config('app.current_user_id', v_admin_id::text, true);
  PERFORM set_config('app.current_tenant_id', '', true);

  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r
  CROSS JOIN core.permissions p
  WHERE r.tenant_id IS NULL
    AND r.code = 'company_admin'
    AND p.code LIKE 'recruitment.%'
  ON CONFLICT DO NOTHING;

  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r
  CROSS JOIN core.permissions p
  WHERE r.tenant_id IS NULL
    AND r.code IN ('hr_manager','site_admin')
    AND p.code IN ('recruitment.read','recruitment.create','recruitment.update')
  ON CONFLICT DO NOTHING;

  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r
  CROSS JOIN core.permissions p
  WHERE r.tenant_id IS NULL
    AND r.code = 'supervisor'
    AND p.code = 'recruitment.read'
  ON CONFLICT DO NOTHING;
END $$;
