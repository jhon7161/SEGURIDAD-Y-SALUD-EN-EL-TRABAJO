-- ============================================================================
-- VAMOSTIO · Actividades de medicina del trabajo desde EMO
-- ============================================================================
BEGIN;

UPDATE sst.standards_catalog
   SET verification_mode = 'mixed',
       auto_rule = 'emo_activities',
       module_hint = 'EMO, recomendaciones y actividades de promoción de la salud.'
 WHERE code = '3.1.2'
   AND deleted_at IS NULL;

COMMIT;
