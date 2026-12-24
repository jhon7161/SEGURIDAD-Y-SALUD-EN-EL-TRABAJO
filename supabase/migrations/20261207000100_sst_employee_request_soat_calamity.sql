-- ---------------------------------------------------------------------------
-- Novedades SOAT y calamidad
--
-- Se registran como tipos de novedad para que alimenten el cuadro de turnos y
-- el tablero mensual de indicadores. El pago no se automatiza: nómina define
-- el tratamiento de cada caso.
-- ---------------------------------------------------------------------------

ALTER TYPE app.employee_request_type
  ADD VALUE IF NOT EXISTS 'soat';

ALTER TYPE app.employee_request_type
  ADD VALUE IF NOT EXISTS 'calamidad';
