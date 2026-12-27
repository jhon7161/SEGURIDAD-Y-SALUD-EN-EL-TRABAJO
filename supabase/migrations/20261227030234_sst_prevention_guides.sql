SET LOCAL lock_timeout='4s';
CREATE TABLE sst.prevention_guides (
 tenant_id uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
 item_id uuid NOT NULL REFERENCES sst.sg_catalog_items(id),
 year integer NOT NULL CHECK(year BETWEEN 2020 AND 2100),
 revision integer NOT NULL CHECK(revision>0),
 author_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 PRIMARY KEY(tenant_id,year,item_id,revision)
);
CREATE INDEX prevention_guide_source ON sst.prevention_guides(item_id,tenant_id,year DESC,revision DESC);
ALTER TABLE sst.prevention_guides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.prevention_guides FROM PUBLIC,anon,authenticated,app_backend;
GRANT SELECT,INSERT ON sst.prevention_guides TO app_backend;
CREATE POLICY prevention_read ON sst.prevention_guides FOR SELECT TO app_backend
 USING(tenant_id=app.current_tenant_id() AND app.has_permission('sst.read'));
CREATE POLICY prevention_insert ON sst.prevention_guides FOR INSERT TO app_backend
 WITH CHECK(tenant_id=app.current_tenant_id() AND author_id=app.current_user_id()
 AND app.has_permission('sst.manage') AND app.has_permission('sst.read') AND app.tenant_write_allowed(tenant_id)
 AND EXISTS(SELECT 1 FROM sst.sg_catalog_items i WHERE i.tenant_id=app.current_tenant_id() AND i.id=item_id AND i.catalog_code='CAT-004' AND i.is_active AND i.deleted_at IS NULL)
 AND EXISTS(SELECT 1 FROM sst.cycles c WHERE c.tenant_id=app.current_tenant_id() AND c.year=prevention_guides.year AND c.status IN ('active','draft')));
