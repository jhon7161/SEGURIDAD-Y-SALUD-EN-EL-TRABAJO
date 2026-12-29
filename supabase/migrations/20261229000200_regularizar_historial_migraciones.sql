-- ============================================================================
-- OPTIMUS SST - Regularizacion del historial de migraciones
-- Deja registradas en supabase_migrations.schema_migrations las migraciones
-- que ya estaban aplicadas en la base remota sin fila de historial.
-- Es idempotente: no modifica estructuras ni datos de negocio.
-- ============================================================================
BEGIN;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES
  ('20261219000100', 'sst_mission_environment_standard_path', NULL),
  ('20261221000100', 'sst_indicator_population', NULL),
  ('20261222000100', 'compliance_annual', NULL),
  ('20261222000200', 'compliance_adjustments', NULL),
  ('20261222000300', 'pesv_management_permissions', NULL),
  ('20261222000400', 'compliance_alert_escalation', NULL),
  ('20261222000500', 'compliance_sgsst_sync', NULL),
  ('20261222000600', 'pesv_module', NULL),
  ('20261222000700', 'pesv_compliance_sync', NULL),
  ('20261222000800', 'pesv_disable_cleanup', NULL),
  ('20261223000100', 'sst_ecosystem', NULL),
  ('20261224000100', 'sst_peligros', NULL),
  ('20261224180000', 'hr_sociodemographic_norm_questionnaire', NULL),
  ('20261224230000', 'sst_demo_413_matrix', NULL),
  ('20261227000100', 'sst_event_shift_sync', NULL),
  ('20261228000100', 'sst_emergency_drill_performance', NULL),
  ('20261228000200', 'catalogos_globales_rls', NULL),
  ('20261229000100', 'sst_legal_engine', NULL),
  ('20261229000200', 'regularizar_historial_migraciones', NULL),
  ('20261229000300', 'auditoria_indices', NULL)
ON CONFLICT (version) DO NOTHING;

COMMIT;
