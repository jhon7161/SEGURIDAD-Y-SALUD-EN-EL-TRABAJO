DO $$
DECLARE
  v_admin uuid;
BEGIN
  SELECT user_id INTO v_admin FROM core.platform_admins WHERE status = 'active' LIMIT 1;
  PERFORM set_config('app.current_user_id', v_admin::text, true);

  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r
  CROSS JOIN core.permissions p
  WHERE r.code IN ('company_admin','th_manager')
    AND r.tenant_id IS NULL
    AND p.code IN ('nm.shift.manage','nm.novelty.manage')
  ON CONFLICT DO NOTHING;
END $$;
