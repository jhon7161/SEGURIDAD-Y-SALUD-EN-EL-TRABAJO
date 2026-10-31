-- ============================================================================
-- VAMOSTIO · Comités · Integración con autoevaluación SST
-- 1.1.6 Conformación COPASST y 1.1.8 Conformación Comité de Convivencia
-- se alimentan del módulo de comités cuando existe acta de conformación.
-- ============================================================================
BEGIN;

UPDATE sst.standards_catalog
   SET auto_rule = 'committee_copasst',
       verification_mode = 'auto',
       module_hint = 'Comités y elecciones',
       updated_at = now()
 WHERE code = '1.1.6' AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET auto_rule = 'committee_convivencia',
       verification_mode = 'auto',
       module_hint = 'Comités y elecciones',
       updated_at = now()
 WHERE code = '1.1.8' AND deleted_at IS NULL;

COMMIT;
