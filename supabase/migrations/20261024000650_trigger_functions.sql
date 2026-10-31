-- ============================================================================
-- VAMOSTIO · Bloque 1 · 06b · Funciones de trigger
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Auditoría genérica
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.audit_row_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_json      jsonb;
  v_old_json      jsonb;
  v_tenant_id     uuid;
  v_entity_id     text;
  v_actor_type    app.audit_actor_type;
  v_changed       text[];
BEGIN
  v_new_json := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) ELSE NULL END;
  v_old_json := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) ELSE NULL END;

  v_tenant_id := COALESCE(
    (v_new_json->>'tenant_id')::uuid,
    (v_old_json->>'tenant_id')::uuid
  );
  v_entity_id := COALESCE(v_new_json->>'id', v_old_json->>'id');

  v_actor_type := CASE
    WHEN app.is_platform_admin() THEN 'platform_admin'::app.audit_actor_type
    WHEN app.current_user_id() IS NOT NULL THEN 'member'::app.audit_actor_type
    ELSE 'system'::app.audit_actor_type
  END;

  IF TG_OP = 'UPDATE' THEN
    SELECT array_agg(n.key)
      INTO v_changed
      FROM jsonb_each(v_new_json) n
     WHERE (v_old_json -> n.key) IS DISTINCT FROM n.value;
  END IF;

  INSERT INTO audit.event_log (
    tenant_id, actor_id, actor_type, entity_table, entity_id, operation,
    before_state, after_state, changed_fields, request_id,
    session_user_name, app_name
  ) VALUES (
    v_tenant_id,
    app.current_user_id(),
    v_actor_type,
    TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
    v_entity_id,
    TG_OP,
    v_old_json,
    v_new_json,
    v_changed,
    app.current_request_id(),
    session_user,
    current_setting('application_name', true)
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ---------------------------------------------------------------------------
-- Límite duro de licencias al activar contratos
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.enforce_license_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit integer;
  v_count integer;
BEGIN
  IF NEW.status = 'active'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'active')
     AND NEW.start_date <= current_date
     AND (NEW.end_date IS NULL OR NEW.end_date >= current_date)
  THEN
    SELECT s.contracted_users
      INTO v_limit
      FROM billing.subscriptions s
     WHERE s.tenant_id = NEW.tenant_id;

    IF v_limit IS NULL THEN
      RAISE EXCEPTION 'license_not_configured: la empresa no tiene suscripción'
        USING ERRCODE = 'P0001';
    END IF;

    v_count := app.active_employee_count(NEW.tenant_id, NEW.employee_id);

    IF v_count + 1 > v_limit THEN
      RAISE EXCEPTION 'license_limit_reached: % colaboradores activos para % licencias contratadas',
        v_count + 1, v_limit
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Validación de asignación de roles
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_membership_role()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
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

    IF v_role_code IN ('company_admin', 'national_hr_manager', 'national_sst_coordinator', 'auditor') THEN
      RAISE EXCEPTION 'No tiene permiso para asignar el rol %', v_role_code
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

-- ---------------------------------------------------------------------------
-- Validación de permisos de un rol (anti-escalada)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_role_permissions()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role_tenant    uuid;
  v_role_is_system boolean;
BEGIN
  SELECT r.tenant_id, r.is_system
    INTO v_role_tenant, v_role_is_system
    FROM core.roles r
   WHERE r.id = NEW.role_id
     AND r.deleted_at IS NULL;

  IF v_role_tenant IS NULL AND NOT v_role_is_system THEN
    RAISE EXCEPTION 'El rol no existe o está eliminado' USING ERRCODE = '23503';
  END IF;

  IF v_role_is_system AND NOT app.is_platform_admin() THEN
    RAISE EXCEPTION 'Los roles del sistema no se modifican desde una empresa'
      USING ERRCODE = '42501';
  END IF;

  IF app.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF app.is_company_admin() THEN
    IF v_role_tenant IS NULL OR v_role_tenant <> app.current_tenant_id() THEN
      RAISE EXCEPTION 'No puede modificar roles de otra empresa' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF v_role_tenant IS NULL OR v_role_tenant <> app.current_tenant_id() THEN
    RAISE EXCEPTION 'No puede modificar roles de otra empresa' USING ERRCODE = '42501';
  END IF;

  IF NOT app.has_permission(NEW.permission_code) THEN
    RAISE EXCEPTION 'No puede otorgar un permiso que usted no tiene: %', NEW.permission_code
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Validación de invitaciones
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

  -- La aceptación o el vencimiento los ejecuta app.accept_invitation. Solo
  -- pueden cambiar el estado y las marcas de aceptación; no la identidad.
  IF TG_OP = 'UPDATE' AND OLD.status = 'pending'
     AND NEW.status IN ('accepted', 'expired') THEN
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

  -- Solo la plataforma invita roles directivos, nacionales o de auditoría.
  IF NOT app.is_platform_admin()
     AND v_role_code IN ('company_admin', 'national_hr_manager',
                         'national_sst_coordinator', 'auditor') THEN
    RAISE EXCEPTION 'Solo el superadministrador puede invitar el rol %', v_role_code
      USING ERRCODE = '42501';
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

-- ---------------------------------------------------------------------------
-- Protección de columnas inmutables de la membresía
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.protect_membership_columns()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF app.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF current_setting('app.system_update', true) = 'true' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.is_owner THEN
      RAISE EXCEPTION 'Solo el superadministrador puede crear el propietario de la empresa'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.is_owner IS DISTINCT FROM OLD.is_owner
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
  THEN
    RAISE EXCEPTION 'Los datos de identidad de la membresía no pueden modificarse desde la empresa'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Validación de colaborador: sede, área, cargo y usuario
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_employee_site()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM core.sites s
    WHERE s.id = NEW.site_id
      AND s.tenant_id = NEW.tenant_id
      AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'La sede no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF NEW.area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.areas a
    WHERE a.id = NEW.area_id
      AND a.tenant_id = NEW.tenant_id
      AND a.deleted_at IS NULL
      AND (a.site_id IS NULL OR a.site_id = NEW.site_id)
  ) THEN
    RAISE EXCEPTION 'El área no pertenece al tenant o no corresponde a la sede'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.position_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.positions p
    WHERE p.id = NEW.position_id
      AND p.tenant_id = NEW.tenant_id
      AND p.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'El cargo no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF NEW.user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM hr.employees e
    WHERE e.tenant_id = NEW.tenant_id
      AND e.user_id = NEW.user_id
      AND e.id <> NEW.id
      AND e.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'El usuario ya está vinculado a otro colaborador de la empresa'
      USING ERRCODE = '23505';
  END IF;

  IF NEW.employment_status = 'active' AND NEW.hire_date IS NULL THEN
    NEW.hire_date := current_date;
  END IF;

  IF NEW.employment_status = 'terminated' AND NEW.termination_date IS NULL THEN
    NEW.termination_date := current_date;
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Validación de contrato: coherencia y asignación de sede
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_contract_employee()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM hr.employees e
    WHERE e.id = NEW.employee_id
      AND e.tenant_id = NEW.tenant_id
      AND e.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'El colaborador no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.sites s
    WHERE s.id = NEW.site_id
      AND s.tenant_id = NEW.tenant_id
      AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'La sede del contrato no pertenece al tenant indicado' USING ERRCODE = '42501';
  END IF;

  -- Mantiene la asignación de sede del colaborador sin exigir un paso manual.
  INSERT INTO hr.employee_sites (
    tenant_id, employee_id, site_id, is_primary, start_date, created_by
  ) VALUES (
    NEW.tenant_id, NEW.employee_id, NEW.site_id, false, NEW.start_date, app.current_user_id()
  )
  ON CONFLICT (employee_id, site_id) DO NOTHING;

  IF NEW.status = 'terminated' AND NEW.end_date IS NULL THEN
    NEW.end_date := current_date;
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Protección de columnas de empresa que solo controla el superadmin
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.protect_tenant_columns()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF app.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF current_setting('app.system_update', true) = 'true' THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.slug IS DISTINCT FROM OLD.slug
     OR NEW.risk_level IS DISTINCT FROM OLD.risk_level
     OR NEW.worker_count IS DISTINCT FROM OLD.worker_count
     OR NEW.tax_id IS DISTINCT FROM OLD.tax_id
     OR NEW.tax_id_type IS DISTINCT FROM OLD.tax_id_type
     OR NEW.country_code IS DISTINCT FROM OLD.country_code
     OR NEW.timezone IS DISTINCT FROM OLD.timezone
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
  THEN
    RAISE EXCEPTION 'Solo el superadministrador puede modificar estado, slug, riesgo, licencias o datos fiscales'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Validación del plan frente a la tabla legal
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_subscription_plan()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_risk           app.risk_level;
  v_workers        integer;
  v_plan_standards integer;
  v_required       integer;
BEGIN
  SELECT t.risk_level, t.worker_count
    INTO v_risk, v_workers
    FROM core.tenants t
   WHERE t.id = NEW.tenant_id
     AND t.deleted_at IS NULL;

  IF v_risk IS NULL THEN
    RAISE EXCEPTION 'La empresa no existe o está eliminada' USING ERRCODE = '23503';
  END IF;

  SELECT p.standards_count INTO v_plan_standards
    FROM billing.plans p
   WHERE p.code = NEW.plan_code
     AND p.is_active;

  IF v_plan_standards IS NULL THEN
    RAISE EXCEPTION 'El plan % no existe o está inactivo', NEW.plan_code USING ERRCODE = '23503';
  END IF;

  -- El set legal se calcula con trabajadores activos reales, no con licencias.
  v_required := app.required_standards(v_workers, v_risk);

  IF v_plan_standards < v_required THEN
    RAISE EXCEPTION 'plan_upgrade_required: % trabajadores activos con riesgo % requieren % estándares y el plan % solo cubre %',
      v_workers, v_risk, v_required, NEW.plan_code, v_plan_standards
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.status = 'trialing' AND NEW.trial_ends_at IS NULL THEN
    NEW.trial_ends_at := NEW.starts_at + interval '30 days';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Historial automático de cambios de licencia, plan y estado
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.log_subscription_changes()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_type app.subscription_event_type;
BEGIN
  IF OLD.contracted_users IS DISTINCT FROM NEW.contracted_users THEN
    INSERT INTO billing.license_events (
      tenant_id, subscription_id, event_type, previous_users, new_users,
      previous_plan_code, new_plan_code, reason, created_by
    ) VALUES (
      NEW.tenant_id, NEW.id,
      CASE WHEN NEW.contracted_users > OLD.contracted_users
           THEN 'increase'::app.license_event_type
           ELSE 'decrease'::app.license_event_type END,
      OLD.contracted_users, NEW.contracted_users,
      OLD.plan_code, NEW.plan_code,
      'subscription_update', app.current_user_id()
    );
  END IF;

  IF OLD.plan_code IS DISTINCT FROM NEW.plan_code THEN
    INSERT INTO billing.license_events (
      tenant_id, subscription_id, event_type, previous_users, new_users,
      previous_plan_code, new_plan_code, reason, created_by
    ) VALUES (
      NEW.tenant_id, NEW.id, 'plan_change'::app.license_event_type,
      NEW.contracted_users, NEW.contracted_users,
      OLD.plan_code, NEW.plan_code,
      'plan_change', app.current_user_id()
    );
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    v_event_type := CASE
      WHEN NEW.status = 'blocked' THEN 'manual_block'::app.subscription_event_type
      WHEN OLD.status = 'blocked' AND NEW.status <> 'blocked' THEN 'manual_unblock'::app.subscription_event_type
      WHEN NEW.status = 'grace' THEN 'grace_started'::app.subscription_event_type
      WHEN NEW.status = 'read_only' THEN 'read_only_started'::app.subscription_event_type
      WHEN NEW.status = 'canceled' THEN 'canceled'::app.subscription_event_type
      ELSE 'status_change'::app.subscription_event_type
    END;

    INSERT INTO billing.subscription_events (
      tenant_id, subscription_id, event_type, from_status, to_status, metadata, created_by
    ) VALUES (
      NEW.tenant_id, NEW.id, v_event_type, OLD.status, NEW.status,
      jsonb_build_object('reason', 'subscription_status_change'),
      app.current_user_id()
    );
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Defaults al crear una empresa
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.on_tenant_created()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO core.tenant_settings (
    tenant_id, branding, contact, social, login_message
  ) VALUES (
    NEW.id,
    jsonb_build_object(
      'logo_url', NEW.logo_url,
      'primary_color', NEW.primary_color
    ),
    jsonb_build_object(
      'email', NEW.email,
      'phone', NEW.phone,
      'address', NEW.address,
      'city', NEW.city,
      'department', NEW.department
    ),
    '{}'::jsonb,
    'Bienvenido a ' || NEW.display_name
  )
  ON CONFLICT (tenant_id) DO NOTHING;

  INSERT INTO core.public_pages (
    tenant_id, slug, title, description, content, status, created_by
  ) VALUES (
    NEW.id,
    NEW.slug,
    NEW.display_name,
    'Página oficial de ' || NEW.display_name,
    jsonb_build_object(
      'hero', jsonb_build_object(
        'title', NEW.display_name,
        'subtitle', 'Seguridad y salud en el trabajo',
        'image', NULL
      ),
      'about', '',
      'services', '[]'::jsonb,
      'contact', jsonb_build_object(
        'email', NEW.email,
        'phone', NEW.phone,
        'address', NEW.address,
        'city', NEW.city
      ),
      'cta', jsonb_build_object('label', 'Ingresar', 'url', '/login')
    ),
    'draft',
    NEW.created_by
  )
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Perfil SST: set legal + materialización de estándares
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.refresh_tenant_standards(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_set app.standard_set;
BEGIN
  SELECT tp.standard_set INTO v_set
    FROM sst.tenant_profiles tp
   WHERE tp.tenant_id = p_tenant_id;

  IF v_set IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM sst.tenant_standards ts WHERE ts.tenant_id = p_tenant_id;

  INSERT INTO sst.tenant_standards (tenant_id, standard_id, is_applicable, source)
  SELECT
    p_tenant_id,
    sc.id,
    true,
    'computed'
  FROM sst.standards_catalog sc
  WHERE sc.deleted_at IS NULL
    AND CASE v_set
          WHEN 'small_7'   THEN sc.std_set_small
          WHEN 'medium_21' THEN sc.std_set_medium
          ELSE sc.std_set_large
        END;
END;
$$;

CREATE OR REPLACE FUNCTION app.on_tenant_profile_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_set   app.standard_set;
  v_count integer;
BEGIN
  v_set := app.compute_standard_set(NEW.worker_count, NEW.risk_level);
  v_count := app.standard_set_count(v_set);

  INSERT INTO sst.tenant_profiles (
    tenant_id, risk_level, worker_count, applicable_standard_count,
    standard_set, computed_at, computed_by, rationale
  ) VALUES (
    NEW.id, NEW.risk_level, NEW.worker_count, v_count,
    v_set, now(), app.current_user_id(),
    format('workers=%s risk=%s -> %s (%s estándares)',
           NEW.worker_count, NEW.risk_level, v_set, v_count)
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    risk_level = EXCLUDED.risk_level,
    worker_count = EXCLUDED.worker_count,
    applicable_standard_count = EXCLUDED.applicable_standard_count,
    standard_set = EXCLUDED.standard_set,
    computed_at = now(),
    computed_by = EXCLUDED.computed_by,
    rationale = EXCLUDED.rationale;

  PERFORM app.refresh_tenant_standards(NEW.id);

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Techo del plan: el set legal no puede superar los estándares del plan
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.enforce_plan_ceiling()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan_standards integer;
BEGIN
  SELECT p.standards_count
    INTO v_plan_standards
    FROM billing.subscriptions s
    JOIN billing.plans p ON p.code = s.plan_code
   WHERE s.tenant_id = NEW.tenant_id;

  IF v_plan_standards IS NOT NULL
     AND NEW.applicable_standard_count > v_plan_standards THEN
    RAISE EXCEPTION 'plan_upgrade_required: el set legal tiene % estándares y el plan solo cubre %',
      NEW.applicable_standard_count, v_plan_standards
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Recalcular trabajadores activos cuando cambia un contrato
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.on_contract_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  PERFORM app.refresh_worker_count(v_tenant_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ---------------------------------------------------------------------------
-- Sincronizar la sede principal del colaborador
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.sync_employee_primary_site()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE hr.employee_sites
     SET is_primary = false
   WHERE employee_id = NEW.id
     AND site_id <> NEW.site_id;

  INSERT INTO hr.employee_sites (
    tenant_id, employee_id, site_id, is_primary, start_date, created_by
  ) VALUES (
    NEW.tenant_id, NEW.id, NEW.site_id, true,
    COALESCE(NEW.hire_date, current_date), app.current_user_id()
  )
  ON CONFLICT (employee_id, site_id) DO UPDATE
    SET is_primary = true;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Último inicio de sesión desde auth.sessions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.on_auth_session_created()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_active_tenant_id uuid;
  v_membership_id    uuid;
  v_tenant_id        uuid;
BEGIN
  SELECT NULLIF(au.raw_app_meta_data->>'active_tenant_id', '')::uuid
    INTO v_active_tenant_id
    FROM auth.users au
   WHERE au.id = NEW.user_id;

  SELECT m.id, m.tenant_id
    INTO v_membership_id, v_tenant_id
    FROM core.memberships m
   WHERE m.user_id = NEW.user_id
     AND m.status = 'active'
     AND m.deleted_at IS NULL
   ORDER BY
     CASE WHEN m.tenant_id = v_active_tenant_id THEN 0 ELSE 1 END,
     m.created_at
   LIMIT 1;

  INSERT INTO audit.login_events (
    tenant_id, user_id, membership_id, login_at, ip, user_agent, success
  ) VALUES (
    v_tenant_id, NEW.user_id, v_membership_id,
    COALESCE(NEW.created_at, now()), NEW.ip, NEW.user_agent, true
  );

  IF v_membership_id IS NOT NULL THEN
    UPDATE core.memberships
       SET last_login_at = COALESCE(NEW.created_at, now())
     WHERE id = v_membership_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app.refresh_all_worker_counts()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant record;
BEGIN
  FOR v_tenant IN SELECT id FROM core.tenants WHERE deleted_at IS NULL LOOP
    PERFORM app.refresh_worker_count(v_tenant.id);
  END LOOP;
END;
$$;

COMMIT;
