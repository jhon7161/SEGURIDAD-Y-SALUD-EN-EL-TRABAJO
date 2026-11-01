-- ============================================================================
-- Continuidad de secuencias y publicación del cuadro de turnos
-- ============================================================================
BEGIN;

-- La secuencia de rotación avanza día a día desde una fecha de anclaje. Así la
-- malla del mes siguiente continúa exactamente donde quedó la anterior.
ALTER TABLE nm.shift_group_members
  ADD COLUMN IF NOT EXISTS rotation_start_date date;

UPDATE nm.shift_group_members gm
   SET rotation_start_date = coalesce(
     (
       SELECT date_trunc('month', min(s.shift_date))::date
         FROM nm.shift_assignments s
        WHERE s.tenant_id = gm.tenant_id
          AND s.employee_id = gm.employee_id
          AND s.deleted_at IS NULL
          AND s.is_additional = false
     ),
     date_trunc('month', current_date)::date
   )
 WHERE gm.rotation_start_date IS NULL;

ALTER TABLE nm.shift_group_members
  ALTER COLUMN rotation_start_date
    SET DEFAULT date_trunc('month', current_date)::date,
  ALTER COLUMN rotation_start_date SET NOT NULL;

CREATE TABLE IF NOT EXISTS nm.shift_board_publications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  month        date NOT NULL,
  scope        text NOT NULL CHECK (scope IN ('employee', 'area')),
  employee_id  uuid REFERENCES hr.employees(id) ON DELETE CASCADE,
  area_id      uuid REFERENCES core.areas(id) ON DELETE CASCADE,
  published_by uuid REFERENCES auth.users(id),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shift_publication_target CHECK (
    (
      scope = 'employee'
      AND employee_id IS NOT NULL
      AND area_id IS NULL
    )
    OR (
      scope = 'area'
      AND area_id IS NOT NULL
      AND employee_id IS NULL
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_publications_employee
  ON nm.shift_board_publications (tenant_id, month, employee_id)
  WHERE scope = 'employee';

CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_publications_area
  ON nm.shift_board_publications (tenant_id, month, area_id)
  WHERE scope = 'area';

CREATE INDEX IF NOT EXISTS idx_shift_publications_month
  ON nm.shift_board_publications (tenant_id, month);

ALTER TABLE nm.shift_board_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_publications_select ON nm.shift_board_publications;
CREATE POLICY shift_publications_select ON nm.shift_board_publications
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
  );

DROP POLICY IF EXISTS shift_publications_write ON nm.shift_board_publications;
CREATE POLICY shift_publications_write ON nm.shift_board_publications
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.shift.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_publications_platform_all ON nm.shift_board_publications;
CREATE POLICY shift_publications_platform_all ON nm.shift_board_publications
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON nm.shift_board_publications
  TO app_backend;

COMMIT;
