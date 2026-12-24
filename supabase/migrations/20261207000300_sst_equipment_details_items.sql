-- ============================================================================
-- VAMOSTIO · SST · Ficha específica y contenido de equipos de emergencia
--
-- Extiende el inventario genérico de sst.equipment para:
--   - extintores: agente, capacidad, recarga, collarín y prueba hidrostática;
--   - gabinetes: tipo, calibre, puntos de agua, hacha, manguera y revisión;
--   - camillas: tipo, araña, inmovilizadores y correas;
--   - botiquines y kits de derrames: contenido con vencimiento por elemento.
--
-- No crea módulos paralelos: usa el mismo equipo e inspecciones existentes.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Atributos propios del tipo de equipo
-- ---------------------------------------------------------------------------
ALTER TABLE sst.equipment
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN sst.equipment.details IS
  'Atributos propios del tipo: extintor, gabinete, camilla, botiquín o kit de derrames.';

-- ---------------------------------------------------------------------------
-- 2. Contenido de botiquines, kits de derrames y dotación de equipos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.equipment_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES sst.equipment(id) ON DELETE CASCADE,
  name         text NOT NULL,
  quantity     numeric(12, 2) NOT NULL DEFAULT 1
               CHECK (quantity >= 0),
  unit         text NOT NULL DEFAULT 'unidad',
  expires_on   date,
  notes        text,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sst_equipment_items_equipment
  ON sst.equipment_items (tenant_id, equipment_id)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sst_equipment_items_expiry
  ON sst.equipment_items (tenant_id, expires_on)
  WHERE deleted_at IS NULL AND expires_on IS NOT NULL;

ALTER TABLE sst.equipment_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS equipment_items_read ON sst.equipment_items;
CREATE POLICY equipment_items_read ON sst.equipment_items
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS equipment_items_write ON sst.equipment_items;
CREATE POLICY equipment_items_write ON sst.equipment_items
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.equipment_items TO app_backend;

DROP TRIGGER IF EXISTS trg_sst_equipment_items_touch ON sst.equipment_items;
CREATE TRIGGER trg_sst_equipment_items_touch
  BEFORE UPDATE ON sst.equipment_items
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sst_equipment_items_audit ON sst.equipment_items;
CREATE TRIGGER trg_sst_equipment_items_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.equipment_items
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMENT ON TABLE sst.equipment_items IS
  'Contenido de botiquines, kits de derrames y dotación con fecha de vencimiento.';

COMMIT;
