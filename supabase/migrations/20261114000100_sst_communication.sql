-- ============================================================================
-- Canales de comunicación SST y seguimiento de auto reportes
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS sst.communication_channels (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('email', 'whatsapp', 'phone', 'internal', 'other')),
  label         text NOT NULL,
  value         text NOT NULL,
  description   text,
  is_default    boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 0,
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sst_communication_channels_tenant
  ON sst.communication_channels (tenant_id, sort_order)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.communication_reports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  channel_id    uuid REFERENCES sst.communication_channels(id) ON DELETE SET NULL,
  employee_id   uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  site_id       uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  subject       text NOT NULL,
  description   text NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  response      text,
  reported_by   uuid REFERENCES auth.users(id),
  responded_by  uuid REFERENCES auth.users(id),
  responded_at  timestamptz,
  closed_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sst_communication_reports_tenant_status
  ON sst.communication_reports (tenant_id, status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sst_communication_reports_employee
  ON sst.communication_reports (tenant_id, employee_id, created_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE sst.communication_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.communication_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sst_communication_channels_read ON sst.communication_channels;
CREATE POLICY sst_communication_channels_read ON sst.communication_channels
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS sst_communication_channels_write ON sst.communication_channels;
CREATE POLICY sst_communication_channels_write ON sst.communication_channels
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS sst_communication_reports_read ON sst.communication_reports;
CREATE POLICY sst_communication_reports_read ON sst.communication_reports
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
    AND deleted_at IS NULL
    AND (
      app.is_own_employee(employee_id)
      OR (
        app.has_permission('sst.manage')
        AND (
          app.has_tenant_wide_access()
          OR app.is_site_accessible(site_id)
        )
      )
    )
  );

DROP POLICY IF EXISTS sst_communication_reports_insert ON sst.communication_reports;
CREATE POLICY sst_communication_reports_insert ON sst.communication_reports
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.is_own_employee(employee_id)
    AND status = 'open'
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS sst_communication_reports_update ON sst.communication_reports;
CREATE POLICY sst_communication_reports_update ON sst.communication_reports
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.communication_channels TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.communication_reports TO app_backend;

INSERT INTO sst.communication_channels
  (tenant_id, kind, label, value, description, is_default, sort_order)
SELECT
  t.id,
  'internal',
  'Canal SST · Reporta y protege',
  'Bandeja interna de la app',
  'Canal interno para reportar condiciones o actos inseguros y hacer seguimiento a la respuesta de SST.',
  true,
  0
FROM core.tenants t
WHERE NOT EXISTS (
  SELECT 1
    FROM sst.communication_channels c
   WHERE c.tenant_id = t.id
     AND c.is_default
     AND c.deleted_at IS NULL
);

COMMIT;
