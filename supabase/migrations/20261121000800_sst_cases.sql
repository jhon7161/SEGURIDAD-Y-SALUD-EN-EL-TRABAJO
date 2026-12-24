-- ============================================================================
-- VAMOSTIO - Casos por áreas (flujo tipo GLPI) para el SG-SST
-- Permite reportar una situación, clasificarla por área y remitirla entre
-- SST, TIC, Mantenimiento, Activos fijos y Compras conservando el historial.
-- ============================================================================
BEGIN;

CREATE SEQUENCE IF NOT EXISTS sst.case_number_seq;
GRANT USAGE, SELECT ON SEQUENCE sst.case_number_seq TO app_backend;

CREATE TABLE IF NOT EXISTS sst.cases (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  case_number           text NOT NULL,
  title                 text NOT NULL,
  description           text NOT NULL,
  category              text NOT NULL DEFAULT 'otro' CHECK (category IN (
    'infraestructura', 'equipo', 'tecnologia', 'seguridad', 'compras', 'otro'
  )),
  priority              text NOT NULL DEFAULT 'medium' CHECK (priority IN (
    'low', 'medium', 'high', 'critical'
  )),
  status                text NOT NULL DEFAULT 'open' CHECK (status IN (
    'open', 'in_progress', 'waiting', 'resolved', 'closed', 'cancelled'
  )),
  origin_area           text NOT NULL DEFAULT 'sst' CHECK (origin_area IN (
    'sst', 'tic', 'mantenimiento', 'activos_fijos', 'compras'
  )),
  current_area          text NOT NULL DEFAULT 'sst' CHECK (current_area IN (
    'sst', 'tic', 'mantenimiento', 'activos_fijos', 'compras'
  )),
  requester_user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  requester_employee_id uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  site_id               uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id               uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  asset_name            text,
  asset_tag             text,
  photo_path            text,
  photo_name            text,
  assigned_user_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution            text,
  resolved_at           timestamptz,
  closed_at             timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CONSTRAINT sst_cases_title_len CHECK (char_length(btrim(title)) >= 3),
  CONSTRAINT sst_cases_description_len CHECK (char_length(btrim(description)) >= 5),
  CONSTRAINT sst_cases_resolution_required CHECK (
    status NOT IN ('resolved', 'closed')
    OR (resolution IS NOT NULL AND btrim(resolution) <> '')
  ),
  CONSTRAINT sst_cases_number_unique UNIQUE (tenant_id, case_number)
);

CREATE INDEX IF NOT EXISTS idx_sst_cases_tenant_status
  ON sst.cases (tenant_id, status, current_area, updated_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_cases_requester
  ON sst.cases (tenant_id, requester_user_id, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_cases_employee
  ON sst.cases (tenant_id, requester_employee_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.case_transfers (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  case_id        uuid NOT NULL REFERENCES sst.cases(id) ON DELETE CASCADE,
  from_area      text NOT NULL CHECK (from_area IN (
    'sst', 'tic', 'mantenimiento', 'activos_fijos', 'compras'
  )),
  to_area        text NOT NULL CHECK (to_area IN (
    'sst', 'tic', 'mantenimiento', 'activos_fijos', 'compras'
  )),
  reason         text NOT NULL,
  notes          text,
  transferred_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sst_case_transfers_different_area CHECK (from_area <> to_area)
);

CREATE INDEX IF NOT EXISTS idx_sst_case_transfers_case
  ON sst.case_transfers (tenant_id, case_id, created_at);

CREATE TABLE IF NOT EXISTS sst.case_activities (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  case_id        uuid NOT NULL REFERENCES sst.cases(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN (
    'creation', 'comment', 'transfer', 'status', 'resolution', 'assignment'
  )),
  body           text,
  from_area      text,
  to_area        text,
  from_status    text,
  to_status      text,
  author_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sst_case_activities_case
  ON sst.case_activities (tenant_id, case_id, created_at);

-- RLS -----------------------------------------------------------------------
ALTER TABLE sst.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.case_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.case_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sst_cases_select ON sst.cases;
CREATE POLICY sst_cases_select ON sst.cases
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND (
      requester_user_id = app.current_user_id()
      OR app.has_permission('case.read')
      OR app.has_permission('case.manage')
      OR (current_area = 'sst' AND app.has_permission('case.area.sst'))
      OR (current_area = 'tic' AND app.has_permission('case.area.tic'))
      OR (current_area = 'mantenimiento' AND app.has_permission('case.area.mantenimiento'))
      OR (current_area = 'activos_fijos' AND app.has_permission('case.area.activos_fijos'))
      OR (current_area = 'compras' AND app.has_permission('case.area.compras'))
    )
  );

DROP POLICY IF EXISTS sst_cases_insert ON sst.cases;
CREATE POLICY sst_cases_insert ON sst.cases
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND requester_user_id = app.current_user_id()
  );

DROP POLICY IF EXISTS sst_cases_update ON sst.cases;
CREATE POLICY sst_cases_update ON sst.cases
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('case.manage')
      OR (current_area = 'sst' AND app.has_permission('case.area.sst'))
      OR (current_area = 'tic' AND app.has_permission('case.area.tic'))
      OR (current_area = 'mantenimiento' AND app.has_permission('case.area.mantenimiento'))
      OR (current_area = 'activos_fijos' AND app.has_permission('case.area.activos_fijos'))
      OR (current_area = 'compras' AND app.has_permission('case.area.compras'))
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('case.manage')
      OR (current_area = 'sst' AND app.has_permission('case.area.sst'))
      OR (current_area = 'tic' AND app.has_permission('case.area.tic'))
      OR (current_area = 'mantenimiento' AND app.has_permission('case.area.mantenimiento'))
      OR (current_area = 'activos_fijos' AND app.has_permission('case.area.activos_fijos'))
      OR (current_area = 'compras' AND app.has_permission('case.area.compras'))
    )
  );

DROP POLICY IF EXISTS sst_case_transfers_select ON sst.case_transfers;
CREATE POLICY sst_case_transfers_select ON sst.case_transfers
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM sst.cases c
       WHERE c.id = case_id
         AND c.tenant_id = sst.case_transfers.tenant_id
         AND c.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS sst_case_transfers_insert ON sst.case_transfers;
CREATE POLICY sst_case_transfers_insert ON sst.case_transfers
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM sst.cases c
       WHERE c.id = case_id
         AND c.tenant_id = sst.case_transfers.tenant_id
         AND c.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS sst_case_activities_select ON sst.case_activities;
CREATE POLICY sst_case_activities_select ON sst.case_activities
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM sst.cases c
       WHERE c.id = case_id
         AND c.tenant_id = sst.case_activities.tenant_id
         AND c.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS sst_case_activities_insert ON sst.case_activities;
CREATE POLICY sst_case_activities_insert ON sst.case_activities
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM sst.cases c
       WHERE c.id = case_id
         AND c.tenant_id = sst.case_activities.tenant_id
         AND c.deleted_at IS NULL
    )
  );

-- Notificaciones de casos: el autor debe poder leer el caso que origina el aviso.
DROP POLICY IF EXISTS notifications_sst_case_insert ON hr.notifications;
CREATE POLICY notifications_sst_case_insert ON hr.notifications
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND entity_type = 'sst_case'
    AND EXISTS (
      SELECT 1 FROM sst.cases c
       WHERE c.id = entity_id
         AND c.tenant_id = hr.notifications.tenant_id
         AND c.deleted_at IS NULL
         AND (
           c.requester_user_id = app.current_user_id()
           OR app.has_permission('case.read')
           OR app.has_permission('case.manage')
           OR (c.current_area = 'sst' AND app.has_permission('case.area.sst'))
           OR (c.current_area = 'tic' AND app.has_permission('case.area.tic'))
           OR (c.current_area = 'mantenimiento' AND app.has_permission('case.area.mantenimiento'))
           OR (c.current_area = 'activos_fijos' AND app.has_permission('case.area.activos_fijos'))
           OR (c.current_area = 'compras' AND app.has_permission('case.area.compras'))
         )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.cases TO app_backend;
GRANT SELECT, INSERT ON sst.case_transfers TO app_backend;
GRANT SELECT, INSERT ON sst.case_activities TO app_backend;

DROP TRIGGER IF EXISTS trg_sst_cases_touch ON sst.cases;
CREATE TRIGGER trg_sst_cases_touch
  BEFORE UPDATE ON sst.cases
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sst_cases_audit ON sst.cases;
CREATE TRIGGER trg_sst_cases_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.cases
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- Permisos ------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('case.read', 'cases', 'read',
   'Ver los casos por áreas y su historial.', 'tenant', true),
  ('case.manage', 'cases', 'manage',
   'Gestionar, remitir y cerrar casos de cualquier área.', 'tenant', true),
  ('case.area.sst', 'cases', 'area_sst',
   'Gestionar los casos del área SST.', 'tenant', true),
  ('case.area.tic', 'cases', 'area_tic',
   'Gestionar los casos del área TIC.', 'tenant', true),
  ('case.area.mantenimiento', 'cases', 'area_mantenimiento',
   'Gestionar los casos del área Mantenimiento.', 'tenant', true),
  ('case.area.activos_fijos', 'cases', 'area_activos_fijos',
   'Gestionar los casos del área Activos fijos.', 'tenant', true),
  ('case.area.compras', 'cases', 'area_compras',
   'Gestionar los casos del área Compras.', 'tenant', true)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope,
  is_system = EXCLUDED.is_system;

-- Los permisos de roles del sistema solo se modifican con contexto de
-- administrador de plataforma. La migración se ejecuta con ese contexto.
DO $$
DECLARE
  v_admin uuid;
BEGIN
  SELECT user_id INTO v_admin
    FROM core.platform_admins
   WHERE status = 'active'
   ORDER BY created_at
   LIMIT 1;
  IF v_admin IS NOT NULL THEN
    PERFORM set_config('app.current_user_id', v_admin::text, true);
  END IF;
END $$;

INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, v.permission_code
FROM core.roles r
JOIN (VALUES
  ('company_admin', 'case.read'),
  ('company_admin', 'case.manage'),
  ('company_admin', 'case.area.sst'),
  ('company_admin', 'case.area.tic'),
  ('company_admin', 'case.area.mantenimiento'),
  ('company_admin', 'case.area.activos_fijos'),
  ('company_admin', 'case.area.compras'),
  ('site_admin', 'case.read'),
  ('site_admin', 'case.manage'),
  ('site_admin', 'case.area.sst'),
  ('site_admin', 'case.area.tic'),
  ('site_admin', 'case.area.mantenimiento'),
  ('site_admin', 'case.area.activos_fijos'),
  ('site_admin', 'case.area.compras'),
  ('sst_manager', 'case.read'),
  ('sst_manager', 'case.manage'),
  ('sst_manager', 'case.area.sst'),
  ('supervisor', 'case.read'),
  ('hr_manager', 'case.read'),
  ('national_hr_manager', 'case.read'),
  ('national_sst_coordinator', 'case.read'),
  ('auditor', 'case.read')
) AS v(role_code, permission_code)
  ON v.role_code = r.code
WHERE r.tenant_id IS NULL
  AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Datos de ejemplo para la empresa demo (solo si aún no hay casos) ----------
DO $$
DECLARE
  v_tenant uuid;
  v_employee uuid;
  v_site uuid;
  v_admin uuid;
  v_case uuid;
  v_number text;
BEGIN
  SELECT id INTO v_tenant
    FROM core.tenants
   WHERE slug = 'demo-integral'
   LIMIT 1;
  IF v_tenant IS NULL THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM sst.cases WHERE tenant_id = v_tenant LIMIT 1) THEN
    RETURN;
  END IF;

  SELECT e.id, e.site_id, coalesce(e.user_id, m.user_id)
    INTO v_employee, v_site, v_admin
    FROM hr.employees e
    LEFT JOIN core.memberships m
      ON m.tenant_id = e.tenant_id
     AND m.status = 'active'
     AND m.deleted_at IS NULL
   WHERE e.tenant_id = v_tenant
     AND e.deleted_at IS NULL
   ORDER BY e.created_at
   LIMIT 1;

  IF v_employee IS NULL THEN
    RETURN;
  END IF;

  v_number := 'CAS-' || to_char(now(), 'YYYY') || '-' ||
              lpad(nextval('sst.case_number_seq')::text, 4, '0');

  INSERT INTO sst.cases (
    tenant_id, case_number, title, description, category, priority, status,
    origin_area, current_area, requester_user_id, requester_employee_id,
    site_id, asset_name, created_at, updated_at
  ) VALUES (
    v_tenant, v_number,
    'Silla ergonómica dañada en recepción',
    'La silla de la recepcionista tiene la base rota y no permite regular la altura. Se reporta para evaluar reparación, reemplazo por inventario o compra.',
    'infraestructura', 'medium', 'open',
    'sst', 'compras', v_admin, v_employee,
    v_site, 'Silla ergonómica oficina', now() - interval '6 days',
    now() - interval '2 days'
  ) RETURNING id INTO v_case;

  INSERT INTO sst.case_transfers
    (tenant_id, case_id, from_area, to_area, reason, notes, transferred_by, created_at)
  VALUES
    (v_tenant, v_case, 'sst', 'mantenimiento',
     'Evaluar si la silla se puede reparar.',
     'La base está rota. Mantenimiento debe confirmar si hay reparación posible.',
     v_admin, now() - interval '5 days'),
    (v_tenant, v_case, 'mantenimiento', 'activos_fijos',
     'No es reparable; verificar disponibilidad en inventario.',
     'La base está vencida y no hay repuesto. Activos fijos debe revisar si existe una silla disponible.',
     v_admin, now() - interval '4 days'),
    (v_tenant, v_case, 'activos_fijos', 'compras',
     'No hay silla disponible; iniciar proceso de compra.',
     'No hay unidades en inventario. Compras debe iniciar la solicitud y confirmar fecha de entrega.',
     v_admin, now() - interval '2 days');

  INSERT INTO sst.case_activities
    (tenant_id, case_id, kind, body, from_area, to_area, author_user_id, created_at)
  VALUES
    (v_tenant, v_case, 'creation',
     'Caso creado desde SST y asignado inicialmente al área SST.',
     NULL, 'sst', v_admin, now() - interval '6 days'),
    (v_tenant, v_case, 'transfer',
     'Remitido a Mantenimiento: evaluar si la silla se puede reparar.',
     'sst', 'mantenimiento', v_admin, now() - interval '5 days'),
    (v_tenant, v_case, 'comment',
     'Mantenimiento revisó la silla: la base está vencida y no hay repuesto disponible. Se remite a Activos fijos.',
     'mantenimiento', NULL, v_admin, now() - interval '4 days'),
    (v_tenant, v_case, 'transfer',
     'Remitido a Activos fijos: verificar si hay una silla disponible en inventario.',
     'mantenimiento', 'activos_fijos', v_admin, now() - interval '4 days'),
    (v_tenant, v_case, 'comment',
     'Activos fijos confirmó que no hay sillas disponibles. Se remite a Compras.',
     'activos_fijos', NULL, v_admin, now() - interval '3 days'),
    (v_tenant, v_case, 'transfer',
     'Remitido a Compras: iniciar solicitud de compra de la silla.',
     'activos_fijos', 'compras', v_admin, now() - interval '2 days');

  v_number := 'CAS-' || to_char(now(), 'YYYY') || '-' ||
              lpad(nextval('sst.case_number_seq')::text, 4, '0');
  INSERT INTO sst.cases (
    tenant_id, case_number, title, description, category, priority, status,
    origin_area, current_area, requester_user_id, requester_employee_id,
    site_id, asset_name, created_at, updated_at
  ) VALUES (
    v_tenant, v_number,
    'Wi-Fi intermitente en el área administrativa',
    'El equipo de varias personas pierde la conexión Wi-Fi durante la mañana y se interrumpe el registro de información.',
    'tecnologia', 'high', 'in_progress',
    'tic', 'tic', v_admin, v_employee,
    v_site, 'Red Wi-Fi administrativa', now() - interval '2 days',
    now() - interval '1 day'
  ) RETURNING id INTO v_case;

  INSERT INTO sst.case_activities
    (tenant_id, case_id, kind, body, from_area, author_user_id, created_at)
  VALUES
    (v_tenant, v_case, 'creation',
     'Caso creado y asignado al área TIC.', 'tic', v_admin, now() - interval '2 days'),
    (v_tenant, v_case, 'comment',
     'TIC está revisando el punto de acceso y la señal en el área administrativa.',
     'tic', v_admin, now() - interval '1 day');

  v_number := 'CAS-' || to_char(now(), 'YYYY') || '-' ||
              lpad(nextval('sst.case_number_seq')::text, 4, '0');
  INSERT INTO sst.cases (
    tenant_id, case_number, title, description, category, priority, status,
    origin_area, current_area, requester_user_id, requester_employee_id,
    site_id, created_at, updated_at
  ) VALUES (
    v_tenant, v_number,
    'Reporte de postura prolongada en puesto de trabajo',
    'El colaborador reporta molestias lumbares por permanecer sentado durante toda la jornada. Solicita evaluación ergonómica y pausas activas.',
    'seguridad', 'medium', 'open',
    'sst', 'sst', v_admin, v_employee,
    v_site, now() - interval '1 day', now() - interval '1 day'
  ) RETURNING id INTO v_case;

  INSERT INTO sst.case_activities
    (tenant_id, case_id, kind, body, from_area, author_user_id, created_at)
  VALUES
    (v_tenant, v_case, 'creation',
     'Caso creado en SST para evaluación ergonómica y seguimiento con el colaborador.',
     'sst', v_admin, now() - interval '1 day');
END;
$$;

COMMIT;
