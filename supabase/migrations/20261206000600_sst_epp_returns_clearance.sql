-- ============================================================================
-- Devolución de EPP uniforme y paz y salvo SST
-- ============================================================================

ALTER TABLE sst.epp_catalog
  ADD COLUMN IF NOT EXISTS is_returnable boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN sst.epp_catalog.is_returnable IS
  'Uniforme o dotación de la empresa que debe devolverse al finalizar la relación laboral.';

CREATE TABLE IF NOT EXISTS sst.epp_returns (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id  uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  returned_at  date NOT NULL DEFAULT current_date,
  received_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sst.epp_return_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  return_id   uuid NOT NULL REFERENCES sst.epp_returns(id) ON DELETE CASCADE,
  epp_id      uuid NOT NULL REFERENCES sst.epp_catalog(id),
  quantity    integer NOT NULL CHECK (quantity > 0),
  condition   text NOT NULL DEFAULT 'bueno'
                CHECK (condition IN ('bueno', 'regular', 'malo')),
  notes       text
);

CREATE TABLE IF NOT EXISTS sst.sst_clearances (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id        uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  certificate_number text NOT NULL,
  certificate_hash   text NOT NULL,
  certificate_html   text,
  issued_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  issued_at          timestamptz NOT NULL DEFAULT now(),
  observations       text,
  returned_items     jsonb NOT NULL DEFAULT '[]'::jsonb,
  status             text NOT NULL DEFAULT 'issued'
                       CHECK (status IN ('issued', 'void')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, certificate_number)
);

CREATE INDEX IF NOT EXISTS idx_epp_returns_employee
  ON sst.epp_returns (tenant_id, employee_id, returned_at DESC);

CREATE INDEX IF NOT EXISTS idx_epp_return_items_return
  ON sst.epp_return_items (tenant_id, return_id);

CREATE INDEX IF NOT EXISTS idx_sst_clearances_employee
  ON sst.sst_clearances (tenant_id, employee_id, issued_at DESC);

ALTER TABLE sst.epp_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.epp_return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.sst_clearances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS epp_returns_read ON sst.epp_returns;
CREATE POLICY epp_returns_read ON sst.epp_returns
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS epp_returns_insert ON sst.epp_returns;
CREATE POLICY epp_returns_insert ON sst.epp_returns
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS epp_return_items_read ON sst.epp_return_items;
CREATE POLICY epp_return_items_read ON sst.epp_return_items
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS epp_return_items_insert ON sst.epp_return_items;
CREATE POLICY epp_return_items_insert ON sst.epp_return_items
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM sst.epp_returns r
       WHERE r.id = sst.epp_return_items.return_id
         AND r.tenant_id = sst.epp_return_items.tenant_id
    )
  );

DROP POLICY IF EXISTS sst_clearances_read ON sst.sst_clearances;
CREATE POLICY sst_clearances_read ON sst.sst_clearances
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS sst_clearances_insert ON sst.sst_clearances;
CREATE POLICY sst_clearances_insert ON sst.sst_clearances
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP TRIGGER IF EXISTS trg_epp_returns_audit ON sst.epp_returns;
CREATE TRIGGER trg_epp_returns_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.epp_returns
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_epp_return_items_audit ON sst.epp_return_items;
CREATE TRIGGER trg_epp_return_items_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.epp_return_items
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_sst_clearances_audit ON sst.sst_clearances;
CREATE TRIGGER trg_sst_clearances_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.sst_clearances
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- En la demo, overol y chaleco son uniformes de la empresa.
UPDATE sst.epp_catalog
   SET is_returnable = true
 WHERE code IN ('EPP-OVEROL', 'EPP-CHALECO')
   AND is_returnable = false;
