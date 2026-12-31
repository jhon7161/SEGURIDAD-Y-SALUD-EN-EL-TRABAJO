-- El canal interno es único por empresa. Su estado activo sigue bajo control de SST.
CREATE UNIQUE INDEX uq_communication_default_tenant
  ON sst.communication_channels (tenant_id)
  WHERE is_default AND deleted_at IS NULL;

ALTER TABLE sst.communication_channels
  ADD CONSTRAINT sst_default_channel_internal
  CHECK (NOT is_default OR deleted_at IS NOT NULL OR kind = 'internal');

-- Alta en la misma transacción que la empresa, antes de que existan sus membresías.
CREATE FUNCTION app.sst_seed_internal_channel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  INSERT INTO sst.communication_channels
    (tenant_id, kind, label, value, description, is_default, sort_order)
  VALUES (NEW.id, 'internal', 'Canal SST · Reporta y protege',
    'Bandeja interna de la app',
    'Canal interno para reportar condiciones o actos inseguros y hacer seguimiento a la respuesta de SST.',
    true, 0)
  ON CONFLICT (tenant_id) WHERE is_default AND deleted_at IS NULL DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION app.sst_seed_internal_channel() FROM PUBLIC, anon, authenticated, app_backend;
CREATE TRIGGER trg_sst_internal_channel
  AFTER INSERT ON core.tenants
  FOR EACH ROW WHEN (NEW.deleted_at IS NULL)
  EXECUTE FUNCTION app.sst_seed_internal_channel();

-- No reactivar ni sustituir configuraciones previas, incluso si se retiraron.
INSERT INTO sst.communication_channels
    (tenant_id, kind, label, value, description, is_default, sort_order)
SELECT t.id, 'internal', 'Canal SST · Reporta y protege',
    'Bandeja interna de la app',
    'Canal interno para reportar condiciones o actos inseguros y hacer seguimiento a la respuesta de SST.',
    true, 0
FROM core.tenants t
WHERE t.deleted_at IS NULL AND NOT EXISTS (
  SELECT 1 FROM sst.communication_channels c WHERE c.tenant_id = t.id AND c.is_default
)
ON CONFLICT (tenant_id) WHERE is_default AND deleted_at IS NULL DO NOTHING;
