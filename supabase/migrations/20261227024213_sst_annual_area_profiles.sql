SET LOCAL lock_timeout = '4s';
CREATE TABLE sst.area_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
 area_id uuid NOT NULL REFERENCES core.areas(id),
 year integer NOT NULL CHECK(year BETWEEN 2020 AND 2100),
 revision integer NOT NULL CHECK(revision>0),
 author_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 data jsonb NOT NULL,
 UNIQUE(tenant_id,area_id,year,revision),
 UNIQUE(tenant_id,area_id,id)
);
ALTER TABLE sst.area_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.area_profiles FROM PUBLIC,anon,authenticated,app_backend;
GRANT SELECT,INSERT ON sst.area_profiles TO app_backend;
CREATE POLICY profiles_read ON sst.area_profiles FOR SELECT TO app_backend
 USING(tenant_id=app.current_tenant_id() AND (app.has_permission('sst.read') OR app.has_permission('sst.manage')));
CREATE POLICY profiles_create ON sst.area_profiles FOR INSERT TO app_backend
 WITH CHECK(tenant_id=app.current_tenant_id() AND author_id=app.current_user_id()
 AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id)
 AND EXISTS(SELECT 1 FROM core.areas a WHERE a.id=area_id AND a.tenant_id=app.current_tenant_id() AND a.deleted_at IS NULL)
 AND EXISTS(SELECT 1 FROM sst.cycles c WHERE c.tenant_id=app.current_tenant_id() AND c.year=area_profiles.year AND c.status IN ('active','draft')));
ALTER TABLE sst.risk_assessments ADD COLUMN area_profile_id uuid, ADD COLUMN area_task_id uuid,
 ADD CONSTRAINT risk_area_profile_fk FOREIGN KEY(tenant_id,area_id,area_profile_id) REFERENCES sst.area_profiles(tenant_id,area_id,id),
 ADD CONSTRAINT risk_area_task_pair CHECK ((area_profile_id IS NULL AND area_task_id IS NULL) OR (area_profile_id IS NOT NULL AND area_task_id IS NOT NULL AND area_id IS NOT NULL AND position_id IS NOT NULL));
CREATE INDEX risk_area_profile_idx ON sst.risk_assessments(tenant_id,area_id,area_profile_id) WHERE area_profile_id IS NOT NULL;
