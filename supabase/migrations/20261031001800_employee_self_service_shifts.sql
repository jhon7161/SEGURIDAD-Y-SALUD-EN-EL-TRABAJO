-- ============================================================================
-- Cuadro de turnos y nómina visibles en el perfil del colaborador
-- ============================================================================
BEGIN;

ALTER TABLE core.tenant_settings
  ADD COLUMN IF NOT EXISTS employee_shift_board_scope text NOT NULL
    DEFAULT 'own_month';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tenant_settings_employee_shift_board_scope_check'
       AND conrelid = 'core.tenant_settings'::regclass
  ) THEN
    ALTER TABLE core.tenant_settings
      ADD CONSTRAINT tenant_settings_employee_shift_board_scope_check
      CHECK (employee_shift_board_scope IN ('own_month', 'area_month', 'area_full'));
  END IF;
END $$;

-- Lectura de sus propios turnos para la nómina y el perfil.
DROP POLICY IF EXISTS shift_assignments_self_select ON nm.shift_assignments;
CREATE POLICY shift_assignments_self_select ON nm.shift_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
  );

DROP POLICY IF EXISTS shift_templates_self_select ON nm.shift_templates;
CREATE POLICY shift_templates_self_select ON nm.shift_templates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM nm.shift_assignments s
       WHERE s.template_id = nm.shift_templates.id
         AND s.tenant_id = nm.shift_templates.tenant_id
         AND s.employee_id = app.current_employee_id()
         AND s.deleted_at IS NULL
    )
  );

-- Filas visibles según la preferencia de la empresa.
CREATE OR REPLACE FUNCTION app.employee_visible_shift_rows(
  p_tenant_id uuid,
  p_employee_id uuid,
  p_start date,
  p_end date
) RETURNS TABLE (
  employee_id uuid,
  employee_name text,
  shift_date date,
  start_time text,
  end_time text,
  status text,
  shift_kind text,
  template_code text,
  is_additional boolean,
  absence_type text,
  is_absence boolean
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
    SELECT coalesce(employee_shift_board_scope, 'own_month') AS scope
      FROM core.tenant_settings
     WHERE tenant_id = p_tenant_id
  ),
  visible AS (
    SELECT e.id
      FROM hr.employees e
      CROSS JOIN me
      CROSS JOIN scope
     WHERE e.tenant_id = p_tenant_id
       AND e.deleted_at IS NULL
       AND (
         (scope.scope = 'own_month' AND e.id = me.id)
         OR (
           scope.scope IN ('area_month', 'area_full')
           AND me.area_id IS NOT NULL
           AND e.area_id = me.area_id
         )
       )
  )
  SELECT s.employee_id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         s.shift_date,
         s.start_time::text,
         s.end_time::text,
         s.status,
         s.shift_kind,
         t.code AS template_code,
         s.is_additional,
         NULL::text AS absence_type,
         false AS is_absence
    FROM nm.shift_assignments s
    JOIN visible v ON v.id = s.employee_id
    JOIN hr.employees e ON e.id = s.employee_id
    LEFT JOIN nm.shift_templates t ON t.id = s.template_id
   WHERE s.tenant_id = p_tenant_id
     AND s.deleted_at IS NULL
     AND s.shift_date BETWEEN p_start AND p_end
  UNION ALL
  SELECT er.employee_id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         d::date AS shift_date,
         NULL::text,
         NULL::text,
         er.request_type::text,
         NULL::text,
         NULL::text,
         false,
         er.request_type::text,
         true
    FROM hr.employee_requests er
    JOIN visible v ON v.id = er.employee_id
    JOIN hr.employees e ON e.id = er.employee_id
    CROSS JOIN LATERAL generate_series(
      er.start_date,
      coalesce(er.end_date, er.start_date),
      interval '1 day'
    ) AS d
   WHERE er.tenant_id = p_tenant_id
     AND er.deleted_at IS NULL
     AND er.status = 'approved'
     AND er.request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso')
     AND d::date BETWEEN p_start AND p_end;
$$;

GRANT EXECUTE ON FUNCTION app.employee_visible_shift_rows(uuid, uuid, date, date)
  TO app_backend;

COMMIT;
