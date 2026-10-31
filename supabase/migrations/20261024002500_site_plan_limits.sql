-- ============================================================================
-- VAMOSTIO · Bloque 1 · 25 · Límites de plan sobre sedes
-- Una sede no puede tener un riesgo superior al permitido por el plan y la
-- cantidad de sedes registradas no puede superar las licencias contratadas.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Riesgos permitidos por plan (unión de la elegibilidad legal activa)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.plan_allowed_risk_levels(p_plan_code app.plan_code)
RETURNS app.risk_level[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    array_agg(r.risk_level ORDER BY r.risk_level),
    ARRAY[]::app.risk_level[]
  )
  FROM (
    SELECT DISTINCT unnest(e.risk_levels) AS risk_level
      FROM billing.plan_eligibility e
     WHERE e.plan_code = p_plan_code
       AND e.is_active
  ) AS r;
$$;

COMMENT ON FUNCTION app.plan_allowed_risk_levels(app.plan_code) IS
  'Niveles de riesgo permitidos por un plan según la elegibilidad legal activa.';

-- ---------------------------------------------------------------------------
-- Límites de plan visibles para el panel de sedes
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.site_plan_limits(p_tenant_id uuid)
RETURNS TABLE (
  plan_code       app.plan_code,
  plan_name       text,
  contracted_users integer,
  site_count      integer,
  allowed_risk_levels app.risk_level[]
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
   WHERE s.tenant_id = p_tenant_id;
$$;

COMMENT ON FUNCTION app.site_plan_limits(uuid) IS
  'Plan, licencias contratadas, sedes registradas y riesgos permitidos por empresa.';

-- ---------------------------------------------------------------------------
-- Trigger de sedes: techo de riesgo y cantidad máxima de sedes
-- ---------------------------------------------------------------------------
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
  -- Las sedes eliminadas no consumen plan ni se validan.
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT s.plan_code, s.contracted_users
    INTO v_plan_code, v_contracted_users
    FROM billing.subscriptions s
   WHERE s.tenant_id = NEW.tenant_id;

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

DROP TRIGGER IF EXISTS trg_sites_plan_limits ON core.sites;
CREATE TRIGGER trg_sites_plan_limits
  BEFORE INSERT OR UPDATE OF risk_level, deleted_at, tenant_id ON core.sites
  FOR EACH ROW EXECUTE FUNCTION app.enforce_site_plan_limits();

-- ---------------------------------------------------------------------------
-- La suscripción no puede quedar por debajo de las sedes ya registradas ni
-- degradar el plan por debajo del riesgo de una sede existente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_subscription_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_risk           app.risk_level;
  v_workers        integer;
  v_plan_standards integer;
  v_required       integer;
  v_site_count     integer;
  v_allowed        app.risk_level[];
  v_bad_site_code  text;
  v_bad_site_risk  app.risk_level;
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

  SELECT count(*)::int
    INTO v_site_count
    FROM core.sites s
   WHERE s.tenant_id = NEW.tenant_id
     AND s.deleted_at IS NULL;

  IF NEW.contracted_users < v_site_count THEN
    RAISE EXCEPTION 'site_limit_reached: % sedes para % licencias contratadas',
      v_site_count, NEW.contracted_users
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.plan_code IS DISTINCT FROM OLD.plan_code THEN
    v_allowed := app.plan_allowed_risk_levels(NEW.plan_code);

    IF array_length(v_allowed, 1) IS NULL THEN
      RAISE EXCEPTION 'plan_eligibility_missing: el plan % no tiene elegibilidad configurada',
        NEW.plan_code
        USING ERRCODE = 'P0001';
    END IF;

    SELECT s.code, s.risk_level
      INTO v_bad_site_code, v_bad_site_risk
      FROM core.sites s
     WHERE s.tenant_id = NEW.tenant_id
       AND s.deleted_at IS NULL
       AND s.risk_level IS NOT NULL
       AND NOT (s.risk_level = ANY (v_allowed))
     ORDER BY s.created_at
     LIMIT 1;

    IF v_bad_site_code IS NOT NULL THEN
      RAISE EXCEPTION 'site_risk_not_allowed: la sede % tiene riesgo % y el plan % solo permite %',
        v_bad_site_code, v_bad_site_risk, NEW.plan_code,
        array_to_string(v_allowed, ', ')
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF NEW.status = 'trialing' AND NEW.trial_ends_at IS NULL THEN
    NEW.trial_ends_at := NEW.starts_at + interval '30 days';
  END IF;

  RETURN NEW;
END;
$$;

COMMIT;
