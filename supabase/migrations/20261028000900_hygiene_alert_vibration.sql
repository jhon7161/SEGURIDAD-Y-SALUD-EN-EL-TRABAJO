-- Incluye vibración en los factores admitidos por las alertas de higiene.

ALTER TABLE sst.hygiene_alerts
  DROP CONSTRAINT IF EXISTS hygiene_alerts_factor_check;

ALTER TABLE sst.hygiene_alerts
  ADD CONSTRAINT hygiene_alerts_factor_check
  CHECK (factor IN ('illumination','noise','temperature','vibration','radiation'));
