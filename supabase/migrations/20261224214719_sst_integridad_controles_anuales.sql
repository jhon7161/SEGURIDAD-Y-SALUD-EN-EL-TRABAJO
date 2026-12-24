-- Refuerza los vínculos empresa → valoración → control sin actualizar datos.
SET LOCAL lock_timeout = '3s';

-- La función existente ya nombra la tabla sst.risk_matrix_levels con su esquema.
ALTER FUNCTION sst.resolve_risk_level() SET search_path = pg_catalog;

CREATE UNIQUE INDEX risk_assessment_company_key ON sst.risk_assessments(tenant_id, id);
CREATE INDEX risk_controls_company_assessment ON sst.risk_controls(tenant_id, risk_assessment_id);
CREATE INDEX risk_controls_assessment ON sst.risk_controls(risk_assessment_id);
CREATE INDEX risk_assessments_hazard ON sst.risk_assessments(hazard_id);
CREATE INDEX risk_assessments_company_date ON sst.risk_assessments(tenant_id, evaluation_date)
  WHERE deleted_at IS NULL;
CREATE INDEX epp_deliveries_company_date ON sst.epp_deliveries(tenant_id, delivered_at);

-- Conservar la referencia anterior mientras PostgreSQL valida el par completo.
ALTER TABLE sst.risk_controls
  ADD CONSTRAINT risk_control_same_company
  FOREIGN KEY (tenant_id, risk_assessment_id)
  REFERENCES sst.risk_assessments(tenant_id, id) ON DELETE CASCADE;

-- Un peligro compartido no tiene propietario. Los personalizados sí lo tienen.
-- La función se ejecuta con los permisos del solicitante y respeta RLS.
CREATE FUNCTION sst.guard_hazard_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM sst.hazard_catalog h
     WHERE h.id=NEW.hazard_id
       AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=NEW.tenant_id)
  ) THEN
    RAISE EXCEPTION 'El peligro no está disponible para la empresa'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER risk_hazard_owner_guard
  BEFORE INSERT OR UPDATE OF tenant_id, hazard_id ON sst.risk_assessments
  FOR EACH ROW EXECUTE FUNCTION sst.guard_hazard_owner();
