-- ============================================================================
-- VAMOSTIO · Comités · Declaración de elegibilidad
-- Resolución 3461 de 2025: el Comité de Convivencia no puede conformarse con
-- trabajadores que tengan una queja de acoso laboral vigente o hayan sido
-- víctimas en el año anterior a su conformación.
-- ============================================================================
BEGIN;

ALTER TABLE sst.committee_candidates
  ADD COLUMN IF NOT EXISTS eligibility_declared boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN sst.committee_candidates.eligibility_declared IS
  'Declaración del candidato de no tener queja de acoso laboral vigente ni haber sido víctima en el último año.';

COMMIT;
