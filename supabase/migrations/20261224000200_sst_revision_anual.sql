BEGIN;
-- Existing global hazards remain shared. Tenant codes use a reserved UUID namespace.
ALTER TABLE sst.hazard_catalog ADD COLUMN owner_tenant_id uuid REFERENCES core.tenants(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX hazard_local_name ON sst.hazard_catalog(owner_tenant_id,factor,lower(btrim(name)))
  WHERE owner_tenant_id IS NOT NULL;
CREATE POLICY hazard_owner_boundary ON sst.hazard_catalog AS RESTRICTIVE FOR SELECT
  USING (owner_tenant_id IS NULL OR owner_tenant_id=app.current_tenant_id());
CREATE POLICY hazard_local_add ON sst.hazard_catalog FOR INSERT TO app_backend
  WITH CHECK (owner_tenant_id=app.current_tenant_id() AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(owner_tenant_id) AND code='LOCAL-'||id::text);
GRANT INSERT ON sst.hazard_catalog TO app_backend;

CREATE TABLE sst.annual_reviews (
  tenant_id uuid NOT NULL,
  year integer NOT NULL,
  entry_id uuid NOT NULL,
  revision integer NOT NULL CHECK(revision>0),
  kind text NOT NULL CHECK(kind IN ('legal','threat','residual')),
  payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
  author_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(tenant_id,year,entry_id,revision),
  FOREIGN KEY(tenant_id,year) REFERENCES sst.cycles(tenant_id,year) ON DELETE RESTRICT
);
CREATE INDEX annual_reviews_newest ON sst.annual_reviews(tenant_id,year,entry_id,revision DESC);
ALTER TABLE sst.annual_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY annual_read ON sst.annual_reviews FOR SELECT TO app_backend USING
 (tenant_id=app.current_tenant_id() AND (app.has_permission('sst.read') OR app.has_permission('sst.manage')));
CREATE POLICY annual_insert ON sst.annual_reviews FOR INSERT TO app_backend WITH CHECK
 (tenant_id=app.current_tenant_id() AND author_id=app.current_user_id() AND app.has_permission('sst.manage')
 AND app.tenant_write_allowed(tenant_id));
REVOKE ALL ON sst.annual_reviews FROM PUBLIC,app_backend;
GRANT SELECT,INSERT ON sst.annual_reviews TO app_backend;

CREATE FUNCTION sst.guard_annual_review() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE state text;
BEGIN
  SELECT status INTO state FROM sst.cycles WHERE tenant_id=NEW.tenant_id AND year=NEW.year FOR UPDATE;
  IF state IS NULL OR state NOT IN ('active','draft') THEN
    RAISE EXCEPTION 'Vigencia no editable' USING ERRCODE='23514';
  END IF;
  IF NEW.revision <> COALESCE((SELECT max(revision) FROM sst.annual_reviews WHERE
    tenant_id=NEW.tenant_id AND year=NEW.year AND entry_id=NEW.entry_id),0)+1 THEN
    RAISE EXCEPTION 'Revisión desactualizada' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER annual_review_guard BEFORE INSERT ON sst.annual_reviews
  FOR EACH ROW EXECUTE FUNCTION sst.guard_annual_review();

CREATE FUNCTION sst.guard_closed_cycle() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.status='closed' THEN
    RAISE EXCEPTION 'Ciclo cerrado' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_closed_cycle BEFORE UPDATE OR DELETE ON sst.cycles
  FOR EACH ROW EXECUTE FUNCTION sst.guard_closed_cycle();
COMMIT;
