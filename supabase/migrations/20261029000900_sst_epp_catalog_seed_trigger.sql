-- ============================================================================
-- VAMOSTIO · Siembra automática del catálogo EPP para empresas nuevas
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.seed_epp_catalog(p_tenant_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO sst.epp_catalog
    (tenant_id, code, name, category, is_special, requires_serial,
     requires_inspection, inspection_frequency_days, useful_life_days,
     min_stock, reorder_point)
  VALUES
    (p_tenant_id, 'EPP-CASCO', 'Casco de seguridad', 'cabeza', false, false, false, NULL, 1825, 2, 5),
    (p_tenant_id, 'EPP-GAFAS', 'Gafas de seguridad', 'visual', false, false, false, NULL, 365, 2, 5),
    (p_tenant_id, 'EPP-AUDITIVO', 'Protección auditiva', 'auditivo', false, false, false, NULL, 180, 5, 10),
    (p_tenant_id, 'EPP-RESPIRADOR', 'Respirador', 'respiratorio', false, false, false, NULL, 90, 5, 10),
    (p_tenant_id, 'EPP-GUANTES', 'Guantes de protección', 'manos', false, false, false, NULL, 90, 10, 20),
    (p_tenant_id, 'EPP-BOTAS', 'Botas de seguridad', 'pies', false, false, false, NULL, 365, 2, 5),
    (p_tenant_id, 'EPP-CHALECO', 'Chaleco reflectivo', 'cuerpo', false, false, false, NULL, 365, 2, 5),
    (p_tenant_id, 'EPP-ARNES', 'Arnés de seguridad', 'alturas', true, true, true, 180, 1825, 1, 2),
    (p_tenant_id, 'EPP-PLOMADO', 'Chaleco plomado', 'radiacion', true, true, true, 365, 1825, 1, 2),
    (p_tenant_id, 'EPP-DIELECTRICO', 'Guantes dieléctricos', 'electrico', true, true, true, 180, 365, 1, 2)
  ON CONFLICT (tenant_id, code) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION app.on_tenant_epp_catalog()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.seed_epp_catalog(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_epp_catalog ON core.tenants;
CREATE TRIGGER trg_tenant_epp_catalog
  AFTER INSERT ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.on_tenant_epp_catalog();

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM core.tenants WHERE deleted_at IS NULL LOOP
    PERFORM app.seed_epp_catalog(r.id);
  END LOOP;
END $$;

COMMIT;
