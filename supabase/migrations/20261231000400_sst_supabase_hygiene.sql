-- ============================================================================
-- OPTIMUS SST - Higiene de Supabase
-- Completa nombres de migraciones aplicadas previamente sin nombre y retira
-- la tabla residual de diagnostico sin uso. No modifica datos de negocio.
-- ============================================================================
BEGIN;

UPDATE supabase_migrations.schema_migrations
   SET name = 'sst_activity_coverage_model'
 WHERE version = '20261230000100' AND name IS NULL;

UPDATE supabase_migrations.schema_migrations
   SET name = 'sst_legal_versioning'
 WHERE version = '20261230000200' AND name IS NULL;

UPDATE supabase_migrations.schema_migrations
   SET name = 'epp_year_pagination'
 WHERE version = '20261231000100' AND name IS NULL;

DROP TABLE IF EXISTS public.diag_child;

COMMIT;
