-- No assessment or control is backfilled. Only explicit links create revisions.
SET LOCAL lock_timeout = '3s';
CREATE TABLE sst.risk_catalog_revisions (
 tenant_id uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
 assessment_id uuid NOT NULL REFERENCES sst.risk_assessments(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK (revision > 0),
 item_id uuid NOT NULL,
 item_code text NOT NULL,
 proposal text NOT NULL,
 previous_notes text,
 accepted_notes text,
 author_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY (tenant_id,assessment_id,revision)
);
ALTER TABLE sst.risk_catalog_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.risk_catalog_revisions FROM PUBLIC,anon,authenticated,app_backend;
GRANT SELECT,INSERT ON sst.risk_catalog_revisions TO app_backend;
CREATE POLICY catalog_revision_read ON sst.risk_catalog_revisions FOR SELECT TO app_backend
 USING (tenant_id=app.current_tenant_id() AND (app.has_permission('sst.read') OR app.has_permission('sst.manage')));
CREATE POLICY catalog_revision_add ON sst.risk_catalog_revisions FOR INSERT TO app_backend
 WITH CHECK (tenant_id=app.current_tenant_id() AND author_id=app.current_user_id()
 AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
 AND EXISTS (SELECT 1 FROM sst.risk_assessments r WHERE r.id=assessment_id AND r.tenant_id=app.current_tenant_id() AND r.deleted_at IS NULL)
 AND EXISTS (SELECT 1 FROM sst.sg_catalog_items i WHERE i.id=item_id AND i.tenant_id=app.current_tenant_id() AND i.catalog_code='CAT-004' AND i.is_active AND i.deleted_at IS NULL));
ALTER TABLE sst.risk_controls ADD CONSTRAINT risk_control_stage_check CHECK
 (status IN ('pendiente','en_ejecucion','implementado','verificado','cerrado'));
ALTER TABLE sst.risk_controls DROP CONSTRAINT risk_controls_status_check;
