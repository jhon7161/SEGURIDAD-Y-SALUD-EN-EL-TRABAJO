-- ============================================================================
-- OPTIMUS SST - Aislamiento de catalogos globales
-- Estos catalogos no tienen tenant_id: deben ser de solo lectura para la API
-- empresarial y administrarse mediante migraciones/roles administrativos.
-- ============================================================================
BEGIN;

DO $$
DECLARE
  relation text;
  policy_name text;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'hr.labor_stability_types',
    'sst.mission_templates',
    'sst.sg_catalog_definitions',
    'sst.sg_components'
  ] LOOP
    policy_name := replace(relation, '.', '_') || '_read';
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('REVOKE ALL ON %s FROM PUBLIC, anon, authenticated', relation);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %s FROM app_backend', relation);
    EXECUTE format('GRANT SELECT ON %s TO app_backend', relation);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %s', policy_name, relation);
    EXECUTE format(
      'CREATE POLICY %I ON %s FOR SELECT TO app_backend USING (true)',
      policy_name,
      relation
    );
  END LOOP;
END $$;

COMMIT;
