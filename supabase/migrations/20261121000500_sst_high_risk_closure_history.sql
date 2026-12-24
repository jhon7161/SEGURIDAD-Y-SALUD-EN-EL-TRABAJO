-- Motivo y notas del cierre de exposición de un trabajador de alto riesgo.
BEGIN;

ALTER TABLE sst.high_risk_workers
  ADD COLUMN IF NOT EXISTS closure_reason text,
  ADD COLUMN IF NOT EXISTS closure_notes text;

COMMIT;
