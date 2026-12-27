SET LOCAL lock_timeout='4s';
CREATE TABLE sst.employee_exposure_reviews (
 tenant_id uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
 employee_id uuid NOT NULL REFERENCES hr.employees(id),
 assessment_id uuid NOT NULL REFERENCES sst.risk_assessments(id),
 site_id uuid NOT NULL REFERENCES core.sites(id),
 year int NOT NULL CHECK(year BETWEEN 2020 AND 2100),
 revision int NOT NULL CHECK(revision>0),
 author_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 decision text NOT NULL CHECK(decision IN ('confirmed','excluded')),
 rationale text NOT NULL CHECK(length(trim(rationale)) BETWEEN 5 AND 600),
 frequency text CHECK(frequency IN ('continua','frecuente','ocasional','esporadica')),
 minutes int CHECK(minutes BETWEEN 1 AND 1440),
 source jsonb NOT NULL,
 CHECK((decision='confirmed' AND frequency IS NOT NULL AND minutes IS NOT NULL)
    OR (decision='excluded' AND frequency IS NULL AND minutes IS NULL)),
 PRIMARY KEY(tenant_id,employee_id,year,assessment_id,revision)
);
CREATE INDEX exposure_by_assessment ON sst.employee_exposure_reviews(tenant_id,assessment_id,year);
ALTER TABLE sst.employee_exposure_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.employee_exposure_reviews FROM PUBLIC,anon,authenticated,app_backend;
GRANT SELECT,INSERT ON sst.employee_exposure_reviews TO app_backend;
CREATE POLICY exposure_read ON sst.employee_exposure_reviews FOR SELECT TO app_backend
 USING(tenant_id=app.current_tenant_id() AND app.has_permission('employee.read') AND app.has_permission('sst.read')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 AND EXISTS(SELECT 1 FROM hr.employees e WHERE e.id=employee_id AND e.tenant_id=app.current_tenant_id() AND e.deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))));
CREATE POLICY exposure_add ON sst.employee_exposure_reviews FOR INSERT TO app_backend
 WITH CHECK(tenant_id=app.current_tenant_id() AND author_id=app.current_user_id()
 AND app.has_permission('employee.read') AND app.has_permission('sst.read') AND app.has_permission('sst.manage')
 AND app.tenant_write_allowed(tenant_id) AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
 AND EXISTS(SELECT 1 FROM hr.employees e JOIN sst.risk_assessments r ON r.tenant_id=e.tenant_id
 AND r.site_id=e.site_id AND r.area_id=e.area_id AND r.position_id=e.position_id
 WHERE e.id=employee_id AND e.tenant_id=app.current_tenant_id() AND e.site_id=employee_exposure_reviews.site_id
 AND e.deleted_at IS NULL AND e.employment_status='active' AND r.id=assessment_id
 AND r.deleted_at IS NULL AND r.status IN ('activo','revisado'))
 AND EXISTS(SELECT 1 FROM sst.cycles c WHERE c.tenant_id=app.current_tenant_id() AND c.year=employee_exposure_reviews.year AND c.status IN ('active','draft')));
