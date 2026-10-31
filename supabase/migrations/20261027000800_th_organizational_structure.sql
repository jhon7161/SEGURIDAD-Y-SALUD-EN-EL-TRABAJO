-- Fase 1: estructura organizacional TH (áreas, cargos y planta de personal).

ALTER TABLE core.areas
  ADD COLUMN IF NOT EXISTS manager_employee_id uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS parent_area_id uuid REFERENCES core.areas(id) ON DELETE SET NULL;

ALTER TABLE core.positions
  ADD COLUMN IF NOT EXISTS code text;

CREATE TABLE IF NOT EXISTS core.area_position_needs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  area_id          uuid NOT NULL REFERENCES core.areas(id) ON DELETE CASCADE,
  position_id      uuid NOT NULL REFERENCES core.positions(id) ON DELETE CASCADE,
  required_count   integer NOT NULL DEFAULT 1 CHECK (required_count >= 0),
  notes            text,
  status           text NOT NULL DEFAULT 'active',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid REFERENCES auth.users(id),
  updated_by       uuid REFERENCES auth.users(id),
  deleted_at       timestamptz,
  UNIQUE (area_id, position_id)
);

CREATE INDEX IF NOT EXISTS idx_area_position_needs_tenant
  ON core.area_position_needs(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_area_position_needs_area
  ON core.area_position_needs(area_id) WHERE deleted_at IS NULL;

ALTER TABLE core.area_position_needs ENABLE ROW LEVEL SECURITY;

CREATE POLICY area_position_needs_member_select ON core.area_position_needs
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('area.read'));
CREATE POLICY area_position_needs_member_insert ON core.area_position_needs
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('area.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY area_position_needs_member_update ON core.area_position_needs
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('area.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY area_position_needs_member_delete ON core.area_position_needs
  FOR DELETE USING (tenant_id = app.current_tenant_id() AND app.has_permission('area.delete') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY area_position_needs_platform_all ON core.area_position_needs
  FOR ALL USING (app.is_platform_admin());

-- Trigger updated_at
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_area_position_needs_updated_at') THEN
    CREATE TRIGGER trg_area_position_needs_updated_at
      BEFORE UPDATE ON core.area_position_needs
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
END $$;
