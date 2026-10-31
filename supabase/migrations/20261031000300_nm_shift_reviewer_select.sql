-- ============================================================================
-- OPTIMUS · Lectura de turnos para revisores de novedades
-- ============================================================================
BEGIN;

-- El UPDATE con RLS requiere que el revisor pueda ver las filas afectadas.
DROP POLICY IF EXISTS shift_assignments_absence_review_select ON nm.shift_assignments;
CREATE POLICY shift_assignments_absence_review_select ON nm.shift_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

COMMIT;
