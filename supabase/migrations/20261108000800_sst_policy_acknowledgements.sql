-- ============================================================================
-- Divulgación y acuse de recibo de la política SST dentro de la aplicación
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.policy_acknowledgements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code   text NOT NULL DEFAULT '2.1.1',
  policy_version  text NOT NULL,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_id     uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, standard_code, policy_version, user_id)
);

CREATE INDEX IF NOT EXISTS idx_policy_acknowledgements_tenant
  ON sst.policy_acknowledgements (tenant_id, standard_code, acknowledged_at DESC);

ALTER TABLE sst.policy_acknowledgements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS policy_acknowledgements_select ON sst.policy_acknowledgements;
CREATE POLICY policy_acknowledgements_select ON sst.policy_acknowledgements
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (
      user_id = app.current_user_id()
      OR app.has_permission('sst.read')
    )
  );

DROP POLICY IF EXISTS policy_acknowledgements_insert ON sst.policy_acknowledgements;
CREATE POLICY policy_acknowledgements_insert ON sst.policy_acknowledgements
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

DROP POLICY IF EXISTS policy_acknowledgements_update ON sst.policy_acknowledgements;
CREATE POLICY policy_acknowledgements_update ON sst.policy_acknowledgements
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.policy_acknowledgements TO app_backend;

DROP TRIGGER IF EXISTS trg_policy_acknowledgements_audit ON sst.policy_acknowledgements;
CREATE TRIGGER trg_policy_acknowledgements_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.policy_acknowledgements
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
