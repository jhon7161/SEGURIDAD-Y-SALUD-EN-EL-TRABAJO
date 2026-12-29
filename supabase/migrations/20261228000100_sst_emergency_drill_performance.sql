-- ============================================================================
-- OPTIMUS SST - Desempeño medible de simulacros de emergencia
-- Guarda objetivo, tiempos y participantes esperados sin alterar registros
-- historicos existentes (columnas nullable).
-- ============================================================================
BEGIN;

ALTER TABLE sst.emergency_drills
  ADD COLUMN IF NOT EXISTS objective text,
  ADD COLUMN IF NOT EXISTS response_time_seconds integer,
  ADD COLUMN IF NOT EXISTS evacuation_time_seconds integer,
  ADD COLUMN IF NOT EXISTS expected_participants integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'emergency_drills_response_time_check'
       AND conrelid = 'sst.emergency_drills'::regclass
  ) THEN
    ALTER TABLE sst.emergency_drills
      ADD CONSTRAINT emergency_drills_response_time_check
      CHECK (response_time_seconds IS NULL OR response_time_seconds BETWEEN 0 AND 86400);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'emergency_drills_evacuation_time_check'
       AND conrelid = 'sst.emergency_drills'::regclass
  ) THEN
    ALTER TABLE sst.emergency_drills
      ADD CONSTRAINT emergency_drills_evacuation_time_check
      CHECK (evacuation_time_seconds IS NULL OR evacuation_time_seconds BETWEEN 0 AND 86400);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'emergency_drills_expected_participants_check'
       AND conrelid = 'sst.emergency_drills'::regclass
  ) THEN
    ALTER TABLE sst.emergency_drills
      ADD CONSTRAINT emergency_drills_expected_participants_check
      CHECK (expected_participants IS NULL OR expected_participants >= 0);
  END IF;
END $$;

COMMENT ON COLUMN sst.emergency_drills.objective IS
  'Objetivo medible del simulacro o emergencia.';
COMMENT ON COLUMN sst.emergency_drills.response_time_seconds IS
  'Tiempo de respuesta registrado en el simulacro, en segundos.';
COMMENT ON COLUMN sst.emergency_drills.evacuation_time_seconds IS
  'Tiempo de evacuacion registrado en el simulacro, en segundos.';
COMMENT ON COLUMN sst.emergency_drills.expected_participants IS
  'Participantes esperados para calcular la cobertura de participacion.';

COMMIT;
