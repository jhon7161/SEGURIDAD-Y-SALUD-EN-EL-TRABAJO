-- Factor adicional para estrés térmico por calor (WBGT), típico en obra.

ALTER TYPE app.hygiene_factor ADD VALUE IF NOT EXISTS 'thermal_stress';

ALTER TABLE sst.hygiene_alerts
  DROP CONSTRAINT IF EXISTS hygiene_alerts_factor_check;

ALTER TABLE sst.hygiene_alerts
  ADD CONSTRAINT hygiene_alerts_factor_check
  CHECK (factor IN (
    'illumination',
    'noise',
    'temperature',
    'thermal_stress',
    'vibration',
    'chemical',
    'ergonomic',
    'biological',
    'psychosocial',
    'non_ionizing',
    'radiation'
  ));
