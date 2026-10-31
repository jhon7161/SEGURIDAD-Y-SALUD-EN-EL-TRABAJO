-- Configuración por empresa de los factores de higiene ocupacional.
-- Permite que cada tenant active solo los factores aplicables a su matriz
-- de riesgos (por ejemplo, radiaciones en clínicas y vibración en obra).

ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'vibration';

CREATE TABLE IF NOT EXISTS sst.hygiene_factor_settings (
  tenant_id    uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  factor_code  text NOT NULL,
  is_enabled   boolean NOT NULL DEFAULT true,
  updated_by   uuid REFERENCES auth.users(id),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, factor_code)
);

ALTER TABLE sst.hygiene_factor_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hygiene_factor_settings_select ON sst.hygiene_factor_settings;
CREATE POLICY hygiene_factor_settings_select ON sst.hygiene_factor_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS hygiene_factor_settings_write ON sst.hygiene_factor_settings;
CREATE POLICY hygiene_factor_settings_write ON sst.hygiene_factor_settings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS hygiene_factor_settings_platform ON sst.hygiene_factor_settings;
CREATE POLICY hygiene_factor_settings_platform ON sst.hygiene_factor_settings
  FOR ALL USING (app.is_platform_admin());
