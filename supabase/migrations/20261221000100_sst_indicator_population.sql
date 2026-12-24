-- Población adicional para los denominadores de los indicadores del artículo 30
-- de la Resolución 0312 de 2019. Son conteos, no usuarios ni colaboradores.
BEGIN;

ALTER TABLE sst.self_assessments
  ADD COLUMN IF NOT EXISTS independent_worker_count integer NOT NULL DEFAULT 0
    CHECK (independent_worker_count >= 0),
  ADD COLUMN IF NOT EXISTS cooperative_worker_count integer NOT NULL DEFAULT 0
    CHECK (cooperative_worker_count >= 0),
  ADD COLUMN IF NOT EXISTS student_worker_count integer NOT NULL DEFAULT 0
    CHECK (student_worker_count >= 0),
  ADD COLUMN IF NOT EXISTS mission_worker_count integer NOT NULL DEFAULT 0
    CHECK (mission_worker_count >= 0),
  ADD COLUMN IF NOT EXISTS contractor_worker_count integer NOT NULL DEFAULT 0
    CHECK (contractor_worker_count >= 0);

COMMIT;
