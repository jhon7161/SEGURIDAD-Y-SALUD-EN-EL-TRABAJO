-- sst.epp_deliveries tenía triggers de auditoría y actualización, pero no la
-- columna updated_at. Se agrega para que la aceptación desde el perfil y las
-- actualizaciones de estado funcionen correctamente.
ALTER TABLE sst.epp_deliveries
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
