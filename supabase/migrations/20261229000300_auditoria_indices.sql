-- ============================================================================
-- OPTIMUS SST - Limpieza de indices de la auditoria de base de datos
-- - Elimina el indice duplicado de ciclos (la restriccion unica ya indexa
--   tenant_id, year con el mismo orden y operador).
-- - Indexa la FK norm_id de requisitos legales para cascadas y mantenimiento.
-- ============================================================================
BEGIN;

DROP INDEX IF EXISTS sst.idx_sst_cycles_tenant_year;

CREATE INDEX IF NOT EXISTS idx_legal_requirements_norm_id
  ON sst.legal_requirements (norm_id)
  WHERE deleted_at IS NULL;

COMMIT;
