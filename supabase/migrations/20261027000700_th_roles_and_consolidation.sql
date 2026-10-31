-- Consolidación de contratos y roles de los módulos TH, SST, NM, JR.

-- 1) Una sola fuente de verdad para contratos: hr.contracts.
DROP TABLE IF EXISTS hr.employment_contracts;

-- 2) Permisos nuevos por módulo.
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('requisition.approve','recruitment','approve','Aprobar o rechazar requisiciones de personal','tenant',true),
  ('vacancy.publish','recruitment','publish','Publicar o cerrar vacantes','tenant',true),
  ('selection.manage','recruitment','manage','Gestionar entrevistas, pruebas y selección','tenant',true),
  ('hiring.manage','recruitment','hire','Contratar y vincular candidatos','tenant',true),
  ('sst.exam.manage','sst','manage','Gestionar exámenes médicos ocupacionales','site',true),
  ('sst.concept.manage','sst','manage','Registrar conceptos ocupacionales','site',true),
  ('sst.recommendation.manage','sst','manage','Gestionar recomendaciones y restricciones','site',true),
  ('nm.shift.manage','nm','manage','Gestionar turnos','site',true),
  ('nm.novelty.manage','nm','manage','Gestionar novedades de nómina','site',true),
  ('nm.payroll.manage','nm','manage','Gestionar liquidación de nómina','tenant',true),
  ('jr.case.manage','jr','manage','Gestionar casos jurídicos','tenant',true),
  ('jr.document.manage','jr','manage','Gestionar documentos jurídicos','tenant',true)
ON CONFLICT (code) DO NOTHING;

-- 3) Roles del sistema por módulo.
DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id INTO v_admin_id FROM core.platform_admins WHERE status = 'active' LIMIT 1;
  PERFORM set_config('app.current_user_id', v_admin_id::text, true);

  INSERT INTO core.roles (tenant_id, code, name, description, scope, is_system)
  SELECT v.tenant_id, v.code, v.name, v.description, v.scope, v.is_system
  FROM (VALUES
    (NULL::uuid,'th_manager','Jefe de Talento Humano','Aprueba requisiciones y gestiona TH','tenant'::app.role_scope,true),
    (NULL::uuid,'th_analyst','Analista de Selección','Publica vacantes y gestiona candidatos','tenant'::app.role_scope,true),
    (NULL::uuid,'area_coordinator','Coordinador de Área','Solicita personal para su área','site'::app.role_scope,true),
    (NULL::uuid,'nm_manager','Jefe de Nómina','Gestiona turnos, novedades y nómina','tenant'::app.role_scope,true),
    (NULL::uuid,'jr_manager','Jefe Jurídico','Gestiona casos y documentos jurídicos','tenant'::app.role_scope,true)
  ) AS v(tenant_id, code, name, description, scope, is_system)
  WHERE NOT EXISTS (
    SELECT 1 FROM core.roles r
    WHERE r.code = v.code AND r.tenant_id IS NULL AND r.deleted_at IS NULL
  );
END $$;

-- 4) Asignación de permisos a los roles.
DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id INTO v_admin_id FROM core.platform_admins WHERE status = 'active' LIMIT 1;
  PERFORM set_config('app.current_user_id', v_admin_id::text, true);

  -- TH manager: todo TH + aprobación
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'th_manager' AND r.tenant_id IS NULL
    AND p.code IN ('employee.read','employee.create','employee.update','employee.delete',
                   'job_profile.read','job_profile.manage','document.read','document.create',
                   'recruitment.read','recruitment.create','recruitment.update','recruitment.delete',
                   'requisition.approve','vacancy.publish','selection.manage','hiring.manage',
                   'contract.read','contract.create','contract.update','contract.terminate',
                   'area.read','area.create','area.update','area.delete',
                   'position.read','position.manage')
  ON CONFLICT DO NOTHING;

  -- TH analyst: publicación y selección
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'th_analyst' AND r.tenant_id IS NULL
    AND p.code IN ('employee.read','job_profile.read','document.read','document.create',
                   'recruitment.read','recruitment.create','recruitment.update',
                   'vacancy.publish','selection.manage','contract.read')
  ON CONFLICT DO NOTHING;

  -- Coordinador de área: requisiciones de su sede
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'area_coordinator' AND r.tenant_id IS NULL
    AND p.code IN ('recruitment.read','recruitment.create','employee.read','job_profile.read','area.read','position.read')
  ON CONFLICT DO NOTHING;

  -- SST manager
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'sst_manager' AND r.tenant_id IS NULL
    AND p.code IN ('sst.read','sst.manage','sst.exam.manage','sst.concept.manage','sst.recommendation.manage',
                   'employee.read','document.read','document.create')
  ON CONFLICT DO NOTHING;

  -- NM manager (prospectivo)
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'nm_manager' AND r.tenant_id IS NULL
    AND p.code IN ('nm.shift.manage','nm.novelty.manage','nm.payroll.manage','employee.read','contract.read')
  ON CONFLICT DO NOTHING;

  -- JR manager
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
  FROM core.roles r CROSS JOIN core.permissions p
  WHERE r.code = 'jr_manager' AND r.tenant_id IS NULL
    AND p.code IN ('jr.case.manage','jr.document.manage','contract.read','contract.update','employee.read','document.read')
  ON CONFLICT DO NOTHING;
END $$;
