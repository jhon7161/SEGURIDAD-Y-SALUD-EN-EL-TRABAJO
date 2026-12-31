-- Los cinco conteos de la autoevaluación tienen el mismo límite que la API.
-- Las restricciones individuales de no negatividad permanecen vigentes.
ALTER TABLE sst.self_assessments
  ADD CONSTRAINT sst_additional_population_limit
  CHECK (greatest(independent_worker_count, cooperative_worker_count,
                  student_worker_count, mission_worker_count,
                  contractor_worker_count) <= 1000000);
