-- ============================================================================
-- VAMOSTIO - Conteo de colaboradores con cuenta para los acuses de la política
-- La rendición de cuentas usa el mismo denominador que la vista de la política:
-- colaboradores activos con usuario habilitado en la plataforma.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.sst_policy_eligible_count(
  p_tenant_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id()
     OR NOT app.has_permission('sst.read') THEN
    RAISE EXCEPTION 'No autorizado para consultar el consolidado SST'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)::int
    INTO v_count
    FROM hr.employees e
   WHERE e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL
     AND e.user_id IS NOT NULL
     AND e.employment_status NOT IN ('terminated', 'inactive');

  RETURN coalesce(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION app.sst_policy_eligible_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.sst_policy_eligible_count(uuid) TO app_backend;

COMMIT;
