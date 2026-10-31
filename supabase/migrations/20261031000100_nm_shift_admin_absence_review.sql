-- ============================================================================
-- OPTIMUS · Turno administrativo y aprobación de novedades por coordinadores
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Nuevo tipo de turno administrativo
-- ---------------------------------------------------------------------------
ALTER TABLE nm.shift_templates
  DROP CONSTRAINT IF EXISTS shift_templates_kind_check;
ALTER TABLE nm.shift_templates
  ADD CONSTRAINT shift_templates_kind_check
  CHECK (kind IN ('oficina', 'operativo', 'especial', 'administrativo'));

ALTER TABLE nm.shift_assignments
  DROP CONSTRAINT IF EXISTS shift_assignments_kind_check;
ALTER TABLE nm.shift_assignments
  ADD CONSTRAINT shift_assignments_kind_check
  CHECK (shift_kind IN ('oficina', 'operativo', 'especial', 'administrativo'));

-- ---------------------------------------------------------------------------
-- 2. El coordinador que aprueba una novedad puede marcar los turnos afectados
--    sin recibir permiso general para programar o modificar turnos.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS shift_assignments_absence_review_update ON nm.shift_assignments;
CREATE POLICY shift_assignments_absence_review_update ON nm.shift_assignments
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.review')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- 3. Plantilla administrativa fija para todas las empresas
--    Lunes a viernes, 8 horas, sin recargos y sin trabajo en festivos.
-- ---------------------------------------------------------------------------
INSERT INTO nm.shift_templates
  (tenant_id, code, name, kind, start_time, end_time, break_minutes, hours,
   days_of_week, legal_basis, notes)
SELECT
  t.id,
  'ADMIN-8H',
  'Administrativo · jornada fija 8 horas',
  'administrativo',
  '08:00',
  '17:00',
  60,
  8,
  '1,2,3,4,5',
  'Código Sustantivo del Trabajo y Ley 2101 de 2021',
  'Turno administrativo fijo de lunes a viernes, sin recargos. No se programa en festivos y descuenta los días de incapacidad, licencia o permiso.'
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM nm.shift_templates st
   WHERE st.tenant_id = t.id AND st.code = 'ADMIN-8H' AND st.deleted_at IS NULL
);

COMMIT;
