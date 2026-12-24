-- Historial de publicaciones de la política del SG-SST.
BEGIN;

CREATE TABLE IF NOT EXISTS sst.policy_publications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code text NOT NULL DEFAULT '2.1.1',
  version       text NOT NULL,
  summary       text,
  policy_date   date,
  signed_by     text,
  published_at  timestamptz NOT NULL DEFAULT now(),
  published_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_policy_publications_version
  ON sst.policy_publications (tenant_id, standard_code, version);

CREATE INDEX IF NOT EXISTS idx_policy_publications_tenant
  ON sst.policy_publications (tenant_id, standard_code, published_at DESC);

ALTER TABLE sst.policy_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS policy_publications_read ON sst.policy_publications;
CREATE POLICY policy_publications_read ON sst.policy_publications
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS policy_publications_insert ON sst.policy_publications;
CREATE POLICY policy_publications_insert ON sst.policy_publications
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT ON sst.policy_publications TO app_backend;

COMMIT;
