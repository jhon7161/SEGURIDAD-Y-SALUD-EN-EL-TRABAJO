-- ============================================================================
-- VAMOSTIO · Bloque 1 · 06 · Funciones de contexto, RBAC, plan y licencias
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Identidad de plataforma
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.is_platform_admin()
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.platform_admins pa
    WHERE pa.user_id = COALESCE(app.current_user_id(), auth.uid())
      AND pa.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app.is_company_admin()
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.memberships m
    JOIN core.membership_roles mr ON mr.membership_id = m.id
    JOIN core.roles r ON r.id = mr.role_id
    WHERE m.user_id = app.current_user_id()
      AND m.tenant_id = app.current_tenant_id()
      AND m.status = 'active'
      AND m.deleted_at IS NULL
      AND r.code = 'company_admin'
      AND mr.site_id IS NULL
  );
$$;

-- ---------------------------------------------------------------------------
-- Permisos y alcance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.has_permission(p_code text)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.memberships m
    JOIN core.membership_roles mr ON mr.membership_id = m.id
    JOIN core.role_permissions rp ON rp.role_id = mr.role_id
    WHERE m.user_id = app.current_user_id()
      AND m.tenant_id = app.current_tenant_id()
      AND m.status = 'active'
      AND m.deleted_at IS NULL
      AND rp.permission_code = p_code
      AND (mr.site_id IS NULL OR mr.site_id = ANY (app.current_site_ids()))
  );
$$;

CREATE OR REPLACE FUNCTION app.has_site_permission(p_code text, p_site_id uuid)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.sites s
    WHERE s.id = p_site_id
      AND s.tenant_id = app.current_tenant_id()
      AND s.deleted_at IS NULL
  )
  AND EXISTS (
    SELECT 1
    FROM core.memberships m
    JOIN core.membership_roles mr ON mr.membership_id = m.id
    JOIN core.role_permissions rp ON rp.role_id = mr.role_id
    WHERE m.user_id = app.current_user_id()
      AND m.tenant_id = app.current_tenant_id()
      AND m.status = 'active'
      AND m.deleted_at IS NULL
      AND rp.permission_code = p_code
      AND (mr.site_id IS NULL OR mr.site_id = p_site_id)
  );
$$;

CREATE OR REPLACE FUNCTION app.has_tenant_wide_access()
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.memberships m
    JOIN core.membership_roles mr ON mr.membership_id = m.id
    WHERE m.user_id = app.current_user_id()
      AND m.tenant_id = app.current_tenant_id()
      AND m.status = 'active'
      AND m.deleted_at IS NULL
      AND mr.site_id IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION app.is_site_accessible(p_site_id uuid)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.sites s
    WHERE s.id = p_site_id
      AND s.tenant_id = app.current_tenant_id()
      AND s.deleted_at IS NULL
  )
  AND (
    app.has_tenant_wide_access()
    OR EXISTS (
      SELECT 1
      FROM core.memberships m
      JOIN core.membership_roles mr ON mr.membership_id = m.id
      WHERE m.user_id = app.current_user_id()
        AND m.tenant_id = app.current_tenant_id()
        AND m.status = 'active'
        AND m.deleted_at IS NULL
        AND mr.site_id = p_site_id
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Estado de cobro: bloquea escrituras en solo lectura / bloqueado
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.tenant_write_allowed(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM billing.subscriptions s
    JOIN core.tenants t ON t.id = s.tenant_id
    WHERE s.tenant_id = p_tenant_id
      AND s.status IN ('trialing', 'active', 'past_due', 'grace')
      AND t.status IN ('onboarding', 'active')
      AND t.deleted_at IS NULL
  );
$$;

-- ---------------------------------------------------------------------------
-- Setter de contexto (siempre dentro de una transacción)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.set_tenant_context(
  p_tenant_id  uuid,
  p_user_id    uuid,
  p_request_id text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_membership_id uuid;
  v_site_ids      uuid[];
  v_permissions   text[];
BEGIN
  IF p_tenant_id IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'tenant_id y user_id son obligatorios' USING ERRCODE = '22023';
  END IF;

  SELECT m.id
    INTO v_membership_id
    FROM core.memberships m
   WHERE m.tenant_id = p_tenant_id
     AND m.user_id = p_user_id
     AND m.status = 'active'
     AND m.deleted_at IS NULL;

  IF v_membership_id IS NULL THEN
    RAISE EXCEPTION 'El usuario no tiene membresía activa en la empresa'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT mr.site_id) FILTER (WHERE mr.site_id IS NOT NULL), ARRAY[]::uuid[])
    INTO v_site_ids
    FROM core.membership_roles mr
   WHERE mr.membership_id = v_membership_id;

  SELECT COALESCE(array_agg(DISTINCT rp.permission_code), ARRAY[]::text[])
    INTO v_permissions
    FROM core.membership_roles mr
    JOIN core.role_permissions rp ON rp.role_id = mr.role_id
   WHERE mr.membership_id = v_membership_id;

  PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
  PERFORM set_config('app.current_user_id', p_user_id::text, true);
  PERFORM set_config('app.current_membership_id', v_membership_id::text, true);
  PERFORM set_config('app.current_site_ids', array_to_string(v_site_ids, ','), true);
  PERFORM set_config('app.current_permissions', array_to_string(v_permissions, ','), true);
  PERFORM set_config('app.request_id', COALESCE(p_request_id, ''), true);
END;
$$;

CREATE OR REPLACE FUNCTION app.set_platform_context(
  p_user_id    uuid,
  p_request_id text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM core.platform_admins pa
    WHERE pa.user_id = p_user_id AND pa.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Usuario no es superadministrador activo' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.current_tenant_id', '', true);
  PERFORM set_config('app.current_user_id', p_user_id::text, true);
  PERFORM set_config('app.current_membership_id', '', true);
  PERFORM set_config('app.current_site_ids', '', true);
  PERFORM set_config('app.current_permissions', '', true);
  PERFORM set_config('app.request_id', COALESCE(p_request_id, ''), true);
END;
$$;

CREATE OR REPLACE FUNCTION app.clear_context() RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('app.current_tenant_id', '', true);
  PERFORM set_config('app.current_user_id', '', true);
  PERFORM set_config('app.current_membership_id', '', true);
  PERFORM set_config('app.current_site_ids', '', true);
  PERFORM set_config('app.current_permissions', '', true);
  PERFORM set_config('app.request_id', '', true);
END;
$$;

CREATE OR REPLACE FUNCTION app.resolve_tenant_by_slug(p_slug text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT t.id
  FROM core.tenants t
  WHERE t.slug = p_slug
    AND t.status IN ('onboarding', 'active')
    AND t.deleted_at IS NULL;
$$;

-- ---------------------------------------------------------------------------
-- Regla legal: sets de 7 / 21 / 60 estándares
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.compute_standard_set(
  p_worker_count integer,
  p_risk_level   app.risk_level
) RETURNS app.standard_set
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_risk_level IN ('IV', 'V') THEN 'large_60'::app.standard_set
    WHEN p_worker_count <= 10       THEN 'small_7'::app.standard_set
    WHEN p_worker_count <= 50       THEN 'medium_21'::app.standard_set
    ELSE 'large_60'::app.standard_set
  END;
$$;

CREATE OR REPLACE FUNCTION app.standard_set_count(p_set app.standard_set)
RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE p_set
    WHEN 'small_7'  THEN 7
    WHEN 'medium_21' THEN 21
    ELSE 60
  END;
$$;

CREATE OR REPLACE FUNCTION app.required_standards(
  p_worker_count integer,
  p_risk_level   app.risk_level
) RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
  SELECT app.standard_set_count(app.compute_standard_set(p_worker_count, p_risk_level));
$$;

CREATE OR REPLACE FUNCTION app.required_plan(
  p_worker_count integer,
  p_risk_level   app.risk_level
) RETURNS app.plan_code
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_risk_level IN ('IV', 'V') OR p_worker_count > 50 THEN 'premium'::app.plan_code
    WHEN p_worker_count <= 10                              THEN 'basic'::app.plan_code
    ELSE 'intermediate'::app.plan_code
  END;
$$;

-- ---------------------------------------------------------------------------
-- Licencias
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.active_employee_count(
  p_tenant_id           uuid,
  p_exclude_employee_id uuid DEFAULT NULL
) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT count(DISTINCT e.id)::integer
  FROM hr.employees e
  JOIN hr.contracts c
    ON c.employee_id = e.id
   AND c.tenant_id = e.tenant_id
  WHERE e.tenant_id = p_tenant_id
    AND e.deleted_at IS NULL
    AND e.employment_status NOT IN ('terminated', 'inactive')
    AND c.deleted_at IS NULL
    AND c.status = 'active'
    AND c.start_date <= current_date
    AND (c.end_date IS NULL OR c.end_date >= current_date)
    AND (p_exclude_employee_id IS NULL OR e.id <> p_exclude_employee_id);
$$;

CREATE OR REPLACE FUNCTION app.refresh_worker_count(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- worker_count es una columna protegida; el cálculo interno se ejecuta como
  -- actualización de sistema y no como edición manual de la empresa.
  PERFORM set_config('app.system_update', 'true', true);
  UPDATE core.tenants
     SET worker_count = app.active_employee_count(p_tenant_id)
   WHERE id = p_tenant_id;
  PERFORM set_config('app.system_update', '', true);
END;
$$;

CREATE OR REPLACE FUNCTION app.license_usage(p_tenant_id uuid)
RETURNS TABLE (
  contracted_users integer,
  active_employees integer,
  usage_pct        numeric,
  warning          boolean,
  over_limit       boolean,
  status           app.billing_status
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    s.contracted_users,
    app.active_employee_count(s.tenant_id) AS active_employees,
    ROUND(
      (app.active_employee_count(s.tenant_id)::numeric / s.contracted_users::numeric) * 100,
      2
    ) AS usage_pct,
    (app.active_employee_count(s.tenant_id)::numeric / s.contracted_users::numeric) >= 0.9
      AS warning,
    app.active_employee_count(s.tenant_id) > s.contracted_users AS over_limit,
    s.status
  FROM billing.subscriptions s
  WHERE s.tenant_id = p_tenant_id;
$$;

-- ---------------------------------------------------------------------------
-- Custom Access Token Hook
-- Agrega tenant, membership, roles, permisos, sedes y estado de cobro al JWT.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claims           jsonb;
  v_user_id          uuid;
  v_membership_id    uuid;
  v_tenant_id        uuid;
  v_roles            text[];
  v_permissions      text[];
  v_site_ids         uuid[];
  v_employee_id      uuid;
  v_billing_status   app.billing_status;
  v_active_tenant_id uuid;
  v_tenant_wide       boolean;
BEGIN
  v_claims := COALESCE(event->'claims', '{}'::jsonb);
  v_user_id := NULLIF(event->>'user_id', '')::uuid;

  IF v_user_id IS NULL THEN
    RETURN v_claims;
  END IF;

  -- Superadministrador de plataforma: sin tenant, sin datos de negocio.
  IF EXISTS (
    SELECT 1 FROM core.platform_admins pa
    WHERE pa.user_id = v_user_id AND pa.status = 'active'
  ) THEN
    RETURN jsonb_set(v_claims, '{platform_admin}', 'true'::jsonb, true);
  END IF;

  v_active_tenant_id := NULLIF(v_claims->'app_metadata'->>'active_tenant_id', '')::uuid;

  SELECT m.id, m.tenant_id
    INTO v_membership_id, v_tenant_id
    FROM core.memberships m
   WHERE m.user_id = v_user_id
     AND m.status = 'active'
     AND m.deleted_at IS NULL
   ORDER BY
     CASE WHEN m.tenant_id = v_active_tenant_id THEN 0 ELSE 1 END,
     m.created_at
   LIMIT 1;

  IF v_membership_id IS NULL THEN
    RETURN v_claims;
  END IF;

  SELECT COALESCE(array_agg(DISTINCT r.code), ARRAY[]::text[])
    INTO v_roles
    FROM core.membership_roles mr
    JOIN core.roles r ON r.id = mr.role_id
   WHERE mr.membership_id = v_membership_id;

  SELECT COALESCE(array_agg(DISTINCT rp.permission_code), ARRAY[]::text[])
    INTO v_permissions
    FROM core.membership_roles mr
    JOIN core.role_permissions rp ON rp.role_id = mr.role_id
   WHERE mr.membership_id = v_membership_id;

  SELECT COALESCE(array_agg(DISTINCT mr.site_id) FILTER (WHERE mr.site_id IS NOT NULL), ARRAY[]::uuid[])
    INTO v_site_ids
    FROM core.membership_roles mr
   WHERE mr.membership_id = v_membership_id;

  SELECT EXISTS (
    SELECT 1
    FROM core.membership_roles mr
    WHERE mr.membership_id = v_membership_id
      AND mr.site_id IS NULL
  ) INTO v_tenant_wide;

  SELECT e.id
    INTO v_employee_id
    FROM hr.employees e
   WHERE e.user_id = v_user_id
     AND e.tenant_id = v_tenant_id
     AND e.deleted_at IS NULL
   LIMIT 1;

  SELECT s.status
    INTO v_billing_status
    FROM billing.subscriptions s
   WHERE s.tenant_id = v_tenant_id;

  v_claims := jsonb_set(v_claims, '{tenant_id}', to_jsonb(v_tenant_id::text), true);
  v_claims := jsonb_set(v_claims, '{membership_id}', to_jsonb(v_membership_id::text), true);
  v_claims := jsonb_set(v_claims, '{roles}', to_jsonb(v_roles), true);
  v_claims := jsonb_set(v_claims, '{permissions}', to_jsonb(v_permissions), true);
  v_claims := jsonb_set(v_claims, '{site_ids}', to_jsonb(v_site_ids), true);
  v_claims := jsonb_set(v_claims, '{tenant_wide}', to_jsonb(v_tenant_wide), true);
  -- to_jsonb(NULL) devuelve SQL NULL y jsonb_set(NULL) anula todo el claim.
  -- Los miembros sin colaborador vinculado y las empresas sin suscripción
  -- deben conservar el resto de claims.
  v_claims := jsonb_set(
    v_claims,
    '{employee_id}',
    COALESCE(to_jsonb(v_employee_id::text), 'null'::jsonb),
    true
  );
  v_claims := jsonb_set(
    v_claims,
    '{billing_status}',
    COALESCE(to_jsonb(v_billing_status::text), 'null'::jsonb),
    true
  );
  v_claims := jsonb_set(
    v_claims,
    '{read_only}',
    COALESCE(
      to_jsonb(v_billing_status IN ('read_only', 'blocked', 'canceled')),
      'true'::jsonb
    ),
    true
  );

  RETURN v_claims;
END;
$$;

-- Wrapper en public para configurarlo desde el dashboard de Supabase Auth.
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.custom_access_token_hook(event);
$$;

COMMIT;
