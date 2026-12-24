-- El estándar 1.1.5 ahora se evalúa desde los trabajadores de alto riesgo,
-- sus mediciones especiales y la dosimetría del año.
BEGIN;

UPDATE sst.standards_catalog
   SET auto_rule = 'high_risk_workers',
       verification_mode = 'mixed',
       updated_at = now()
 WHERE code = '1.1.5'
   AND deleted_at IS NULL;

COMMIT;
