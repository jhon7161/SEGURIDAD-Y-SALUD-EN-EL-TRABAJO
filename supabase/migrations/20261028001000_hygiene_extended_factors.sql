-- Amplía los factores de higiene y permite límites específicos por medición
-- (sustancias peligrosas, ergonomía, biológico, psicosocial y radiaciones
-- no ionizantes).

ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'chemical';
ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'ergonomic';
ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'biological';
ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'psychosocial';
ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'non_ionizing';

ALTER TABLE sst.environmental_measurements
  ADD COLUMN IF NOT EXISTS agent text,
  ADD COLUMN IF NOT EXISTS limit_value numeric(12,3),
  ADD COLUMN IF NOT EXISTS limit_reference text;

ALTER TABLE sst.hygiene_alerts
  DROP CONSTRAINT IF EXISTS hygiene_alerts_factor_check;

ALTER TABLE sst.hygiene_alerts
  ADD CONSTRAINT hygiene_alerts_factor_check
  CHECK (factor IN (
    'illumination',
    'noise',
    'temperature',
    'vibration',
    'chemical',
    'ergonomic',
    'biological',
    'psychosocial',
    'non_ionizing',
    'radiation'
  ));
