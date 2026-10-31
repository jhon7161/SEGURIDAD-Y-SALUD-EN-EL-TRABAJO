-- ============================================================================
-- VAMOSTIO · Bloque 1 · 11 · Catálogo RBAC, roles del sistema, planes y precios
-- Los precios son marcadores de posición en COP: el superadmin debe editarlos.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('tenant.read',      'tenant',      'read',       'Ver los datos generales de la empresa.', 'tenant', true),
  ('tenant.update',    'tenant',      'update',     'Actualizar los datos editables de la empresa.', 'tenant', true),

  ('site.read',        'sites',       'read',       'Ver las sedes a las que tiene acceso.', 'site', true),
  ('site.create',      'sites',       'create',     'Crear sedes de la empresa.', 'tenant', true),
  ('site.update',      'sites',       'update',     'Actualizar sedes a las que tiene acceso.', 'site', true),
  ('site.delete',      'sites',       'delete',     'Eliminar sedes de la empresa.', 'tenant', true),

  ('area.read',        'areas',       'read',       'Ver áreas de la empresa o de su sede.', 'site', true),
  ('area.create',      'areas',       'create',     'Crear áreas.', 'site', true),
  ('area.update',      'areas',       'update',     'Actualizar áreas.', 'site', true),
  ('area.delete',      'areas',       'delete',     'Eliminar áreas.', 'site', true),

  ('position.read',    'positions',   'read',       'Ver cargos de la empresa.', 'tenant', true),
  ('position.manage',  'positions',   'manage',     'Crear, actualizar y eliminar cargos.', 'tenant', true),

  ('employee.read',    'employees',   'read',       'Ver colaboradores de las sedes accesibles.', 'site', true),
  ('employee.create',  'employees',   'create',     'Crear colaboradores en las sedes accesibles.', 'site', true),
  ('employee.update',  'employees',   'update',     'Actualizar colaboradores de las sedes accesibles.', 'site', true),
  ('employee.terminate','employees',  'terminate',  'Terminar la relación laboral de un colaborador.', 'site', true),

  ('contract.read',    'contracts',   'read',       'Ver contratos de las sedes accesibles.', 'site', true),
  ('contract.create',  'contracts',   'create',     'Crear contratos.', 'site', true),
  ('contract.update',  'contracts',   'update',     'Actualizar contratos.', 'site', true),
  ('contract.terminate','contracts',  'terminate',  'Terminar contratos.', 'site', true),

  ('document.read',    'documents',   'read',       'Ver documentos de colaboradores.', 'site', true),
  ('document.create',  'documents',   'create',     'Cargar documentos de colaboradores.', 'site', true),
  ('document.delete',  'documents',   'delete',     'Eliminar documentos de colaboradores.', 'site', true),

  ('membership.read',  'memberships', 'read',       'Ver miembros y sus roles.', 'tenant', true),
  ('membership.invite','memberships', 'invite',     'Invitar miembros a la empresa.', 'tenant', true),
  ('membership.update','memberships', 'update',     'Actualizar o suspender miembros.', 'tenant', true),
  ('membership.revoke','memberships', 'revoke',     'Revocar el acceso de miembros.', 'tenant', true),

  ('role.read',        'roles',       'read',       'Ver roles y permisos.', 'tenant', true),
  ('role.create',      'roles',       'create',     'Crear roles personalizados.', 'tenant', true),
  ('role.update',      'roles',       'update',     'Actualizar roles y sus permisos.', 'tenant', true),
  ('role.delete',      'roles',       'delete',     'Eliminar roles personalizados.', 'tenant', true),
  ('role.assign',      'roles',       'assign',     'Asignar o retirar roles a miembros.', 'tenant', true),

  ('billing.read',     'billing',     'read',       'Ver la suscripción y el consumo de licencias.', 'tenant', true),
  ('license.read',     'billing',     'read_license','Ver el plan y las licencias contratadas.', 'tenant', true),

  ('public_page.read', 'public_pages','read',       'Ver la página pública de la empresa.', 'tenant', true),
  ('public_page.update','public_pages','update',    'Editar la página pública de la empresa.', 'tenant', true),
  ('public_page.publish','public_pages','publish',  'Publicar o despublicar la página pública.', 'tenant', true),

  ('settings.read',    'settings',    'read',       'Ver la configuración de la empresa.', 'tenant', true),
  ('settings.update',  'settings',    'update',     'Actualizar la configuración de la empresa.', 'tenant', true),

  ('report.read',      'reports',     'read',       'Ver indicadores y reportes.', 'tenant', true),
  ('audit.read',       'audit',       'read',       'Ver la bitácora de auditoría.', 'tenant', true),

  ('sst.read',         'sst',         'read',       'Ver el perfil SST y los estándares aplicables.', 'tenant', true),
  ('sst.manage',       'sst',         'manage',     'Gestionar la información SST de las sedes accesibles.', 'site', true)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope,
  is_system = EXCLUDED.is_system;

-- ---------------------------------------------------------------------------
-- Roles del sistema
-- ---------------------------------------------------------------------------
INSERT INTO core.roles (tenant_id, code, name, description, scope, is_system, is_read_only)
SELECT v.tenant_id, v.code, v.name, v.description, v.scope::app.role_scope, v.is_system, v.is_read_only
FROM (VALUES
  (NULL::uuid, 'company_admin', 'Administrador de empresa',
   'Administra toda la empresa, sus sedes, miembros, roles y configuración.', 'tenant', true, false),
  (NULL::uuid, 'site_admin', 'Administrador de sede',
   'Administra una sede: colaboradores, contratos, documentos y miembros de la sede.', 'site', true, false),
  (NULL::uuid, 'hr_manager', 'Gestor de talento humano',
   'Gestiona colaboradores, contratos y documentos de toda la empresa.', 'tenant', true, false),
  (NULL::uuid, 'sst_manager', 'Gestor de SST',
   'Gestiona el perfil SST y los estándares de toda la empresa.', 'tenant', true, false),
  (NULL::uuid, 'supervisor', 'Supervisor',
   'Consulta colaboradores, contratos y estándares de su sede.', 'site', true, false),
  (NULL::uuid, 'employee', 'Colaborador',
   'Consulta su propia información y la página pública de la empresa.', 'site', true, false),
  (NULL::uuid, 'national_hr_manager', 'Gerente nacional de talento humano',
   'Rol nacional de solo lectura sobre colaboradores, contratos y miembros de todas las sedes.', 'tenant', true, true),
  (NULL::uuid, 'national_sst_coordinator', 'Coordinador nacional de SST',
   'Rol nacional de solo lectura sobre el perfil SST y los estándares de todas las sedes.', 'tenant', true, true),
  (NULL::uuid, 'auditor', 'Auditor',
   'Rol de solo lectura para auditoría de toda la empresa.', 'tenant', true, true)
) AS v(tenant_id, code, name, description, scope, is_system, is_read_only)
WHERE NOT EXISTS (
  SELECT 1 FROM core.roles r
  WHERE r.tenant_id IS NULL
    AND r.code = v.code
    AND r.deleted_at IS NULL
);

-- ---------------------------------------------------------------------------
-- Permisos por rol
-- ---------------------------------------------------------------------------
INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, p.permission_code
FROM (VALUES
  -- company_admin: todo el catálogo de empresa y sede
  ('company_admin','tenant.read'), ('company_admin','tenant.update'),
  ('company_admin','site.read'), ('company_admin','site.create'), ('company_admin','site.update'), ('company_admin','site.delete'),
  ('company_admin','area.read'), ('company_admin','area.create'), ('company_admin','area.update'), ('company_admin','area.delete'),
  ('company_admin','position.read'), ('company_admin','position.manage'),
  ('company_admin','employee.read'), ('company_admin','employee.create'), ('company_admin','employee.update'), ('company_admin','employee.terminate'),
  ('company_admin','contract.read'), ('company_admin','contract.create'), ('company_admin','contract.update'), ('company_admin','contract.terminate'),
  ('company_admin','document.read'), ('company_admin','document.create'), ('company_admin','document.delete'),
  ('company_admin','membership.read'), ('company_admin','membership.invite'), ('company_admin','membership.update'), ('company_admin','membership.revoke'),
  ('company_admin','role.read'), ('company_admin','role.create'), ('company_admin','role.update'), ('company_admin','role.delete'), ('company_admin','role.assign'),
  ('company_admin','billing.read'), ('company_admin','license.read'),
  ('company_admin','public_page.read'), ('company_admin','public_page.update'), ('company_admin','public_page.publish'),
  ('company_admin','settings.read'), ('company_admin','settings.update'),
  ('company_admin','report.read'), ('company_admin','audit.read'),
  ('company_admin','sst.read'), ('company_admin','sst.manage'),

  -- site_admin
  ('site_admin','site.read'), ('site_admin','site.update'),
  ('site_admin','area.read'), ('site_admin','area.create'), ('site_admin','area.update'), ('site_admin','area.delete'),
  ('site_admin','position.read'),
  ('site_admin','employee.read'), ('site_admin','employee.create'), ('site_admin','employee.update'), ('site_admin','employee.terminate'),
  ('site_admin','contract.read'), ('site_admin','contract.create'), ('site_admin','contract.update'), ('site_admin','contract.terminate'),
  ('site_admin','document.read'), ('site_admin','document.create'), ('site_admin','document.delete'),
  ('site_admin','membership.read'), ('site_admin','membership.invite'), ('site_admin','membership.update'), ('site_admin','membership.revoke'),
  ('site_admin','role.read'), ('site_admin','role.assign'),
  ('site_admin','public_page.read'), ('site_admin','settings.read'),
  ('site_admin','report.read'), ('site_admin','sst.read'), ('site_admin','sst.manage'),

  -- hr_manager
  ('hr_manager','tenant.read'), ('hr_manager','site.read'),
  ('hr_manager','area.read'), ('hr_manager','position.read'),
  ('hr_manager','employee.read'), ('hr_manager','employee.create'), ('hr_manager','employee.update'), ('hr_manager','employee.terminate'),
  ('hr_manager','contract.read'), ('hr_manager','contract.create'), ('hr_manager','contract.update'), ('hr_manager','contract.terminate'),
  ('hr_manager','document.read'), ('hr_manager','document.create'), ('hr_manager','document.delete'),
  ('hr_manager','membership.read'), ('hr_manager','role.read'),
  ('hr_manager','public_page.read'), ('hr_manager','settings.read'),
  ('hr_manager','report.read'), ('hr_manager','sst.read'),

  -- sst_manager
  ('sst_manager','tenant.read'), ('sst_manager','site.read'),
  ('sst_manager','area.read'), ('sst_manager','position.read'),
  ('sst_manager','employee.read'), ('sst_manager','document.read'), ('sst_manager','document.create'), ('sst_manager','document.delete'),
  ('sst_manager','public_page.read'), ('sst_manager','settings.read'),
  ('sst_manager','report.read'), ('sst_manager','sst.read'), ('sst_manager','sst.manage'),

  -- supervisor
  ('supervisor','site.read'), ('supervisor','area.read'), ('supervisor','position.read'),
  ('supervisor','employee.read'), ('supervisor','contract.read'), ('supervisor','document.read'),
  ('supervisor','public_page.read'), ('supervisor','report.read'), ('supervisor','sst.read'),

  -- employee
  ('employee','site.read'), ('employee','position.read'),
  ('employee','public_page.read'), ('employee','sst.read'),

  -- national_hr_manager (solo lectura)
  ('national_hr_manager','tenant.read'), ('national_hr_manager','site.read'),
  ('national_hr_manager','area.read'), ('national_hr_manager','position.read'),
  ('national_hr_manager','employee.read'), ('national_hr_manager','contract.read'), ('national_hr_manager','document.read'),
  ('national_hr_manager','membership.read'), ('national_hr_manager','role.read'),
  ('national_hr_manager','public_page.read'), ('national_hr_manager','settings.read'),
  ('national_hr_manager','report.read'), ('national_hr_manager','sst.read'), ('national_hr_manager','audit.read'),

  -- national_sst_coordinator (solo lectura)
  ('national_sst_coordinator','tenant.read'), ('national_sst_coordinator','site.read'),
  ('national_sst_coordinator','area.read'), ('national_sst_coordinator','position.read'),
  ('national_sst_coordinator','employee.read'), ('national_sst_coordinator','document.read'),
  ('national_sst_coordinator','public_page.read'), ('national_sst_coordinator','settings.read'),
  ('national_sst_coordinator','report.read'), ('national_sst_coordinator','sst.read'), ('national_sst_coordinator','audit.read'),

  -- auditor (solo lectura)
  ('auditor','tenant.read'), ('auditor','site.read'),
  ('auditor','area.read'), ('auditor','position.read'),
  ('auditor','employee.read'), ('auditor','contract.read'), ('auditor','document.read'),
  ('auditor','membership.read'), ('auditor','role.read'),
  ('auditor','billing.read'), ('auditor','license.read'),
  ('auditor','public_page.read'), ('auditor','settings.read'),
  ('auditor','report.read'), ('auditor','sst.read'), ('auditor','audit.read')
) AS p(role_code, permission_code)
JOIN core.roles r
  ON r.tenant_id IS NULL
 AND r.code = p.role_code
 AND r.deleted_at IS NULL
JOIN core.permissions perm
  ON perm.code = p.permission_code
ON CONFLICT (role_id, permission_code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Planes
-- ---------------------------------------------------------------------------
INSERT INTO billing.plans (code, name, description, standards_count, is_active)
SELECT v.code::app.plan_code, v.name, v.description, v.standards_count, true
FROM (VALUES
  ('basic', 'Básico', 'Cubre el set legal de 7 estándares para empresas pequeñas de riesgo I-III.', 7),
  ('intermediate', 'Intermedio', 'Cubre el set legal de 21 estándares para empresas de 11 a 50 trabajadores de riesgo I-III.', 21),
  ('premium', 'Premium', 'Cubre el set legal completo de 60 estándares para empresas grandes o de riesgo IV-V.', 60)
) AS v(code, name, description, standards_count)
WHERE NOT EXISTS (
  SELECT 1 FROM billing.plans p WHERE p.code = v.code::app.plan_code
);

-- ---------------------------------------------------------------------------
-- Elegibilidad legal (Resolución 0312 de 2019)
-- ---------------------------------------------------------------------------
INSERT INTO billing.plan_eligibility
  (plan_code, min_workers, max_workers, risk_levels, standards_count, is_active)
SELECT v.plan_code::app.plan_code, v.min_workers, v.max_workers,
       v.risk_levels::app.risk_level[], v.standards_count, true
FROM (VALUES
  ('basic', 1, 10, '{I,II,III}', 7),
  ('intermediate', 11, 50, '{I,II,III}', 21),
  ('premium', 1, 10, '{IV,V}', 60),
  ('premium', 11, 50, '{IV,V}', 60),
  ('premium', 51, NULL::integer, '{I,II,III,IV,V}', 60)
) AS v(plan_code, min_workers, max_workers, risk_levels, standards_count)
WHERE NOT EXISTS (
  SELECT 1 FROM billing.plan_eligibility e
  WHERE e.plan_code = v.plan_code::app.plan_code
    AND e.min_workers = v.min_workers
    AND e.max_workers IS NOT DISTINCT FROM v.max_workers
    AND e.is_active
);

-- ---------------------------------------------------------------------------
-- Precios de referencia en COP (marcadores de posición editables)
-- ---------------------------------------------------------------------------
INSERT INTO billing.plan_prices
  (plan_code, min_users, max_users, monthly_price_cop, annual_price_cop, is_active)
SELECT v.plan_code::app.plan_code, v.min_users, v.max_users, v.monthly, v.annual, true
FROM (VALUES
  ('basic', 1, 10, 149000::numeric, 1490000::numeric),
  ('basic', 11, 50, 249000::numeric, 2490000::numeric),
  ('basic', 51, 100, 349000::numeric, 3490000::numeric),
  ('basic', 101, 250, 449000::numeric, 4490000::numeric),
  ('basic', 251, NULL::integer, 549000::numeric, 5490000::numeric),

  ('intermediate', 1, 10, 249000::numeric, 2490000::numeric),
  ('intermediate', 11, 50, 399000::numeric, 3990000::numeric),
  ('intermediate', 51, 100, 549000::numeric, 5490000::numeric),
  ('intermediate', 101, 250, 699000::numeric, 6990000::numeric),
  ('intermediate', 251, NULL::integer, 849000::numeric, 8490000::numeric),

  ('premium', 1, 10, 399000::numeric, 3990000::numeric),
  ('premium', 11, 50, 599000::numeric, 5990000::numeric),
  ('premium', 51, 100, 799000::numeric, 7990000::numeric),
  ('premium', 101, 250, 999000::numeric, 9990000::numeric),
  ('premium', 251, NULL::integer, 1199000::numeric, 11990000::numeric)
) AS v(plan_code, min_users, max_users, monthly, annual)
WHERE NOT EXISTS (
  SELECT 1 FROM billing.plan_prices pp
  WHERE pp.plan_code = v.plan_code::app.plan_code
    AND pp.min_users = v.min_users
    AND pp.max_users IS NOT DISTINCT FROM v.max_users
    AND pp.is_active
);

-- ---------------------------------------------------------------------------
-- Página pública de la plataforma (contenido inicial editable)
-- ---------------------------------------------------------------------------
INSERT INTO core.platform_pages
  (slug, title, description, content, seo, status, published_at)
SELECT
  'inicio',
  'VAMOSTIO',
  'Plataforma de gestión de seguridad y salud en el trabajo para empresas colombianas.',
  jsonb_build_object(
    'hero', jsonb_build_object(
      'title', 'Cumplir la Resolución 0312 nunca fue tan claro',
      'subtitle', 'Gestiona colaboradores, sedes, estándares SST y licencias desde un solo lugar.',
      'cta', jsonb_build_object('label', 'Conocer la plataforma', 'url', '/contacto')
    ),
    'features', jsonb_build_array(
      jsonb_build_object('title', 'Multiempresa y multisede', 'description', 'Cada empresa y cada sede operan con datos aislados.'),
      jsonb_build_object('title', 'Estándares 7 / 21 / 60', 'description', 'El set legal se calcula con trabajadores activos y nivel de riesgo.'),
      jsonb_build_object('title', 'Roles y permisos', 'description', 'Roles fijos y personalizados con alcance por empresa o sede.'),
      jsonb_build_object('title', 'Licencias y facturación', 'description', 'Control de usuarios contratados, consumo y estado de cobro.')
    ),
    'contact', jsonb_build_object('email', 'contacto@vamostio.com')
  ),
  jsonb_build_object(
    'title', 'VAMOSTIO · Seguridad y salud en el trabajo',
    'description', 'Plataforma multiempresa para gestionar el cumplimiento de la Resolución 0312 de 2019.'
  ),
  'published',
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM core.platform_pages p WHERE p.slug = 'inicio'
);

COMMIT;
