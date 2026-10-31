-- ============================================================================
-- VAMOSTIO · Contexto de estándar en los módulos que lo justifican
-- Permite mostrar “Volver al estándar” desde cualquier módulo.
-- ============================================================================
BEGIN;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/estandares?standard=' || code
 WHERE code IN ('1.1.1', '1.1.2', '2.1.1')
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/afiliaciones?standard=' || code
 WHERE code = '1.1.4'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/comites?standard=' || code
 WHERE code IN ('1.1.6', '1.1.8')
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/colaboradores?standard=' || code
 WHERE code = '3.1.1'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/emo?standard=' || code
 WHERE code IN ('3.1.2', '3.1.3', '3.1.4', '3.1.5', '3.1.6')
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/riesgos?standard=' || code
 WHERE code IN ('4.1.1', '4.1.2', '4.1.3', '4.2.1', '4.2.2', '4.2.3')
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/higiene?standard=' || code
 WHERE code = '4.1.4'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/epp?standard=' || code
 WHERE code = '4.2.6'
   AND deleted_at IS NULL;

COMMIT;
