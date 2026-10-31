-- ============================================================================
-- VAMOSTIO · Bloque 1 · 26 · Endurecimiento de límites de sedes
-- Restringe helpers SECURITY DEFINER al contexto del tenant y serializa los
-- cambios concurrentes de sedes/suscripción para evitar exceder límites.
-- ============================================================================
BEGIN;

-- La función devuelve datos comerciales/operativos y debe usarse únicamente
-- dentro del contexto transaccional de la empresa autenticada.
CREATE OR REPLACE FUNCTION app.site_plan_limits(p_tenant_id uuid)
RETURNS TABLE (
  plan_code            app.plan_code,
  plan_name            text,
  contracted_users     integer,
  site_count           integer,
  allowed_risk_levels  app.risk_level[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.plan_code,
         p.name,
         s.contracted_users,
         (
           SELECT count(*)::int
             FROM core.sites st
            WHERE st.tenant_id = s.tenant_id
              AND st.deleted_at IS NULL
         ),
         app.plan_allowed_risk_levels(s.plan_code)
    FROM billing.subscriptions s
    JOIN billing.plans p ON p.code = s.plan_code
   WHERE s.tenant_id = p_tenant_id
     AND p_tenant_id = app.current_tenant_id();
$$;

-- Las funciones definidas por usuario suelen recibir EXECUTE para PUBLIC.
-- Reducimos el acceso al backend y quitamos invocación directa a clientes.
REVOKE ALL ON FUNCTION app.site_plan_limits(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION app.site_plan_limits(uuid) TO app_backend;

REVOKE ALL ON FUNCTION app.plan_allowed_risk_levels(app.plan_code)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION app.plan_allowed_risk_levels(app.plan_code)
  TO app_backend;

-- Serializa el conteo por empresa bloqueando la fila única de suscripción.
-- Así inserciones paralelas y cambios de licencias/plan no pueden validar
-- simultáneamente contra el mismo conteo obsoleto.
CREATE OR REPLACE FUNCTION app.enforce_site_plan_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan_code        app.plan_code;
  v_contracted_users integer;
  v_allowed          app.risk_level[];
  v_site_count       integer;
  v_new_count        integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    RAISE EXCEPTION 'No se permite cambiar la empresa de una sede'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT s.plan_code, s.contracted_users
    INTO v_plan_code, v_contracted_users
    FROM billing.subscriptions s
   WHERE s.tenant_id = NEW.tenant_id
   FOR UPDATE;

  IF v_plan_code IS NULL THEN
    RAISE EXCEPTION 'subscription_required: la empresa no tiene una suscripción'
      USING ERRCODE = 'P0001';
  END IF;

  v_allowed := app.plan_allowed_risk_levels(v_plan_code);

  IF array_length(v_allowed, 1) IS NULL THEN
    RAISE EXCEPTION 'plan_eligibility_missing: el plan % no tiene elegibilidad configurada',
      v_plan_code
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.risk_level IS NOT NULL
     AND NOT (NEW.risk_level = ANY (v_allowed)) THEN
    RAISE EXCEPTION 'site_risk_not_allowed: el riesgo % supera el permitido por el plan % (riesgos permitidos: %)',
      NEW.risk_level, v_plan_code, array_to_string(v_allowed, ', ')
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::int
    INTO v_site_count
    FROM core.sites s
   WHERE s.tenant_id = NEW.tenant_id
     AND s.deleted_at IS NULL;

  IF TG_OP = 'INSERT'
     OR (TG_OP = 'UPDATE'
         AND (OLD.deleted_at IS NOT NULL
              OR OLD.tenant_id IS DISTINCT FROM NEW.tenant_id)) THEN
    v_new_count := v_site_count + 1;
  ELSE
    v_new_count := v_site_count;
  END IF;

  IF v_new_count > v_contracted_users THEN
    RAISE EXCEPTION 'site_limit_reached: % sedes para % licencias contratadas',
      v_new_count, v_contracted_users
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- Migración solo de funciones/ACL; el trigger continúa asociado a la función.

COMMIT;
