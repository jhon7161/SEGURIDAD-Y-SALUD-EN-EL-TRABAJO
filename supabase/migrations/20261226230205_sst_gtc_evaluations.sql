SET LOCAL lock_timeout = '3s';
CREATE TABLE sst.gtc_evaluations (
 tenant_id uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
 assessment_id uuid NOT NULL REFERENCES sst.risk_assessments(id) ON DELETE CASCADE,
 year integer NOT NULL CHECK(year BETWEEN 2000 AND 2200),
 revision integer NOT NULL CHECK(revision>0),
 author_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 data jsonb NOT NULL,
 PRIMARY KEY(tenant_id,assessment_id,year,revision)
);
ALTER TABLE sst.gtc_evaluations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.gtc_evaluations FROM PUBLIC,anon,authenticated,app_backend;
GRANT SELECT,INSERT ON sst.gtc_evaluations TO app_backend;
CREATE POLICY gtc_read ON sst.gtc_evaluations FOR SELECT TO app_backend
 USING(tenant_id=app.current_tenant_id() AND (app.has_permission('sst.read') OR app.has_permission('sst.manage')));
CREATE POLICY gtc_add ON sst.gtc_evaluations FOR INSERT TO app_backend
 WITH CHECK(tenant_id=app.current_tenant_id() AND author_id=app.current_user_id()
 AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
 AND EXISTS(SELECT 1 FROM sst.risk_assessments r WHERE r.id=assessment_id AND r.tenant_id=app.current_tenant_id() AND r.deleted_at IS NULL)
 AND EXISTS(SELECT 1 FROM sst.cycles c WHERE c.tenant_id=app.current_tenant_id() AND c.year=gtc_evaluations.year AND c.status IN ('active','draft')));
