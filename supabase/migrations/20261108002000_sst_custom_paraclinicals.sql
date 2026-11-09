-- ============================================================================
-- Exámenes personalizados del profesiograma por empresa
-- Los registros con tenant_id NULL siguen siendo el catálogo global.
-- ============================================================================
BEGIN;

ALTER TABLE sst.paraclinical_catalog
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES core.tenants(id) ON DELETE CASCADE;

COMMENT ON COLUMN sst.paraclinical_catalog.tenant_id IS
  'NULL = examen global del catálogo; con valor = examen propio de la empresa.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_paraclinical_catalog_tenant_name
  ON sst.paraclinical_catalog (tenant_id, lower(name))
  WHERE tenant_id IS NOT NULL;

DROP POLICY IF EXISTS paraclinical_catalog_read ON sst.paraclinical_catalog;
CREATE POLICY paraclinical_catalog_read ON sst.paraclinical_catalog
  FOR SELECT USING (
    app.current_user_id() IS NOT NULL
    AND (
      tenant_id IS NULL
      OR tenant_id = app.current_tenant_id()
      OR app.is_platform_admin()
    )
  );

DROP POLICY IF EXISTS paraclinical_catalog_tenant_write ON sst.paraclinical_catalog;
CREATE POLICY paraclinical_catalog_tenant_write ON sst.paraclinical_catalog
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

COMMIT;
