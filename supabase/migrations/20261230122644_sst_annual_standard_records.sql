-- Keep pre-existing records untouched. A modification date is not a reporting year.
CREATE TABLE sst.standard_records_annual (
  LIKE sst.standard_records INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
  year integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, standard_code, year),
  UNIQUE (tenant_id, standard_code, year, id),
  FOREIGN KEY (tenant_id) REFERENCES core.tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (standard_code) REFERENCES sst.standard_workspace_definitions(standard_code),
  FOREIGN KEY (responsible_user_id) REFERENCES auth.users(id) ON DELETE SET NULL,
  FOREIGN KEY (responsible_employee_id) REFERENCES hr.employees(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES auth.users(id),
  FOREIGN KEY (updated_by) REFERENCES auth.users(id),
  FOREIGN KEY (override_by) REFERENCES auth.users(id)
);
CREATE TABLE sst.standard_record_history_annual (
  LIKE sst.standard_record_history INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
  year integer NOT NULL,
  PRIMARY KEY (id),
  FOREIGN KEY (tenant_id, standard_code, year, record_id)
    REFERENCES sst.standard_records_annual(tenant_id, standard_code, year, id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES auth.users(id)
);
CREATE INDEX standard_history_annual_lookup
  ON sst.standard_record_history_annual (tenant_id, standard_code, year, created_at DESC, id DESC);

ALTER TABLE sst.standard_records_annual ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.standard_record_history_annual ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sst.standard_records_annual, sst.standard_record_history_annual FROM PUBLIC, anon, authenticated, app_backend;
GRANT SELECT, INSERT, UPDATE ON sst.standard_records_annual TO app_backend;
GRANT SELECT, INSERT ON sst.standard_record_history_annual TO app_backend;

CREATE POLICY records_read ON sst.standard_records_annual FOR SELECT TO app_backend
  USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));
CREATE POLICY history_read ON sst.standard_record_history_annual FOR SELECT TO app_backend
  USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.read'));

-- Guard mutations independently of the API. Lock against concurrent closure.
CREATE FUNCTION sst.guard_annual_standard_write() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE cycle_status text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.tenant_id, NEW.year, NEW.standard_code, NEW.id) IS DISTINCT FROM
       (OLD.tenant_id, OLD.year, OLD.standard_code, OLD.id) THEN
      RAISE EXCEPTION 'No se puede trasladar una ficha a otra vigencia o empresa';
    END IF;
  END IF;
  SELECT c.status::text INTO cycle_status FROM sst.cycles c WHERE c.tenant_id=NEW.tenant_id AND c.year=NEW.year
    FOR SHARE;
  IF cycle_status IN ('closing','closed') THEN
    RAISE EXCEPTION 'La vigencia no admite cambios';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION sst.guard_annual_standard_write() FROM PUBLIC, anon, authenticated;
CREATE POLICY records_insert ON sst.standard_records_annual FOR INSERT TO app_backend
  WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY records_update ON sst.standard_records_annual FOR UPDATE TO app_backend
  USING (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
  WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY history_insert ON sst.standard_record_history_annual FOR INSERT TO app_backend
  WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id));
CREATE TRIGGER annual_record_guard BEFORE INSERT OR UPDATE ON sst.standard_records_annual
  FOR EACH ROW EXECUTE FUNCTION sst.guard_annual_standard_write();
CREATE TRIGGER annual_history_guard BEFORE INSERT ON sst.standard_record_history_annual
  FOR EACH ROW EXECUTE FUNCTION sst.guard_annual_standard_write();
CREATE TRIGGER annual_record_touch BEFORE UPDATE ON sst.standard_records_annual
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER annual_record_audit AFTER INSERT OR UPDATE OR DELETE ON sst.standard_records_annual
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();
