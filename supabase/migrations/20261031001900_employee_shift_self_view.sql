-- ============================================================================
-- Autoservicio de turnos: colaboradores visibles y lectura de configuración
-- ============================================================================
BEGIN;

-- La empresa decide si el colaborador ve solo sus turnos o todo el cuadro de
-- su área. La función evita exponer colaboradores de otras áreas y no incluye
-- salarios ni datos contractuales.
CREATE OR REPLACE FUNCTION app.employee_visible_shift_employees(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS TABLE (
  employee_id uuid,
  employee_name text,
  position_name text,
  group_code text,
  group_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH me AS (
    SELECT e.id, e.area_id
      FROM hr.employees e
     WHERE e.id = p_employee_id
       AND e.tenant_id = p_tenant_id
       AND e.deleted_at IS NULL
  ),
  scope AS (
    SELECT CASE
             WHEN me.area_id IS NULL THEN 'own_month'
             ELSE coalesce(s.employee_shift_board_scope, 'own_month')
           END AS scope
      FROM me
      LEFT JOIN core.tenant_settings s ON s.tenant_id = p_tenant_id
  )
  SELECT e.id AS employee_id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         p.name AS position_name,
         g.code AS group_code,
         g.name AS group_name
    FROM hr.employees e
    CROSS JOIN me
    CROSS JOIN scope
    LEFT JOIN core.positions p
      ON p.id = e.position_id
     AND p.tenant_id = e.tenant_id
     AND p.deleted_at IS NULL
    LEFT JOIN nm.shift_group_members gm
      ON gm.employee_id = e.id
     AND gm.tenant_id = e.tenant_id
    LEFT JOIN nm.shift_groups g ON g.id = gm.group_id
   WHERE e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL
     AND e.employment_status NOT IN ('terminated', 'inactive')
     AND (
       (scope.scope = 'own_month' AND e.id = me.id)
       OR (
         scope.scope IN ('area_month', 'area_full')
         AND me.area_id IS NOT NULL
         AND e.area_id = me.area_id
       )
     )
   ORDER BY e.first_name, e.last_name;
$$;

GRANT EXECUTE ON FUNCTION app.employee_visible_shift_employees(uuid, uuid)
  TO app_backend;

-- La configuración de recargos y horas es necesaria para calcular la nómina
-- estimada del propio colaborador. La escritura sigue reservada a nm.shift.manage.
DROP POLICY IF EXISTS shift_settings_self_select ON nm.shift_settings;
CREATE POLICY shift_settings_self_select ON nm.shift_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.current_employee_id() IS NOT NULL
  );

COMMIT;
