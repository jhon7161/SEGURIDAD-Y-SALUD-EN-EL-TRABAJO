-- ============================================================================
-- VAMOSTIO · Bloque 1 · 28 · search_path fijo en funciones sin SECURITY DEFINER
-- Evita que un esquema controlado por el atacante (o pg_temp) secuestre la
-- resolución de funciones/operadores dentro de estas funciones. Todas las
-- referencias internas están calificadas por esquema, por lo que pg_catalog
-- es suficiente y no cambia el comportamiento.
-- ============================================================================
BEGIN;

-- Contexto transaccional (init)
CREATE OR REPLACE FUNCTION app.current_tenant_id() RETURNS uuid
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_membership_id() RETURNS uuid
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.current_membership_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_site_ids() RETURNS uuid[]
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN NULLIF(current_setting('app.current_site_ids', true), '') IS NULL
      THEN ARRAY[]::uuid[]
    ELSE string_to_array(current_setting('app.current_site_ids', true), ',')::uuid[]
  END;
$$;

CREATE OR REPLACE FUNCTION app.current_permissions() RETURNS text[]
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN NULLIF(current_setting('app.current_permissions', true), '') IS NULL
      THEN ARRAY[]::text[]
    ELSE string_to_array(current_setting('app.current_permissions', true), ',')
  END;
$$;

CREATE OR REPLACE FUNCTION app.current_request_id() RETURNS text
LANGUAGE sql VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.request_id', true), '');
$$;

CREATE OR REPLACE FUNCTION app.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app.assert_context() RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF app.current_user_id() IS NULL THEN
    RAISE EXCEPTION 'Contexto de usuario no establecido' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- Contexto (functions)
CREATE OR REPLACE FUNCTION app.clear_context() RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog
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

-- Regla legal
CREATE OR REPLACE FUNCTION app.compute_standard_set(
  p_worker_count integer,
  p_risk_level   app.risk_level
) RETURNS app.standard_set
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog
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
SET search_path = pg_catalog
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
SET search_path = pg_catalog
AS $$
  SELECT app.standard_set_count(app.compute_standard_set(p_worker_count, p_risk_level));
$$;

CREATE OR REPLACE FUNCTION app.required_plan(
  p_worker_count integer,
  p_risk_level   app.risk_level
) RETURNS app.plan_code
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN p_risk_level IN ('IV', 'V') OR p_worker_count > 50 THEN 'premium'::app.plan_code
    WHEN p_worker_count <= 10                              THEN 'basic'::app.plan_code
    ELSE 'intermediate'::app.plan_code
  END;
$$;

COMMIT;
