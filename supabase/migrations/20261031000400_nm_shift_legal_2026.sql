-- ============================================================================
-- OPTIMUS · Parámetros legales 2026
-- ============================================================================
BEGIN;

-- Jornada máxima de 42 horas semanales (Ley 2101 de 2021): 210 horas/mes.
ALTER TABLE nm.shift_settings
  ADD COLUMN IF NOT EXISTS monthly_hours numeric(5,2) NOT NULL DEFAULT 210
    CHECK (monthly_hours BETWEEN 1 AND 300);

-- Límite de trabajo suplementario: 2 horas diarias (CST art. 167A).
ALTER TABLE nm.shift_assignments
  DROP CONSTRAINT IF EXISTS shift_assignments_extra_hours_check;
ALTER TABLE nm.shift_assignments
  ADD CONSTRAINT shift_assignments_extra_hours_check
  CHECK (extra_hours BETWEEN 0 AND 2);

-- Turno administrativo adicional: permite sábados, domingos y festivos.
COMMENT ON COLUMN nm.shift_assignments.is_additional IS
  'Turno adicional. En administrativos permite sábados, domingos y festivos con los recargos legales.';

COMMIT;
