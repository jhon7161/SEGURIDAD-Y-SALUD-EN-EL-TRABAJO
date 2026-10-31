-- ============================================================================
-- VAMOSTIO · Tallas del colaborador para la terminal de entrega de EPP
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.employee_size_profile(p_employee_id uuid)
RETURNS TABLE (
  gender text,
  shirt_size text,
  pants_size text,
  boot_size text
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT e.gender, sp.shirt_size, sp.pants_size, sp.boot_size
    FROM hr.employees e
    LEFT JOIN hr.employee_sociodemographic_profiles sp
      ON sp.employee_id = e.id AND sp.tenant_id = e.tenant_id
   WHERE e.id = p_employee_id
     AND e.tenant_id = app.current_tenant_id()
     AND e.deleted_at IS NULL
     AND (
       app.has_permission('employee.read')
       OR app.has_permission('sst.read')
       OR app.has_permission('sst.manage')
       OR e.user_id = app.current_user_id()
     );
$$;

GRANT EXECUTE ON FUNCTION app.employee_size_profile(uuid) TO app_backend;

COMMIT;
