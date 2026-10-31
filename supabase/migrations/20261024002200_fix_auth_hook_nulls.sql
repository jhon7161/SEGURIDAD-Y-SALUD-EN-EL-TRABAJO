-- ============================================================================
-- VAMOSTIO · Bloque 1 · 22 · Hook de Auth: claims nulos no anulan el JWT
-- Un company_admin sin colaborador vinculado, o una empresa sin suscripción,
-- deben conservar tenant_id, roles y permisos. to_jsonb(NULL) devuelve SQL
-- NULL y jsonb_set(NULL) anulaba todo el objeto de claims.
-- ============================================================================
BEGIN;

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
  v_tenant_wide      boolean;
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

COMMIT;
