-- ============================================================================
-- VAMOSTIO · SST · Ajustes de autoevaluación
-- - Corrige la fuente de los primeros estándares del catálogo.
-- - Permite leer la autoevaluación a roles que gestionan SST aunque su rol
--   personalizado no incluya explícitamente sst.read.
-- ============================================================================
BEGIN;

UPDATE sst.standards_catalog
   SET module_hint = 'Asignación de responsable SST (por definir)',
       updated_at = now()
 WHERE code = '1.1.1' AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET module_hint = 'Asignación de responsabilidades (por definir)',
       updated_at = now()
 WHERE code = '1.1.2' AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET module_hint = 'Presupuesto SST (por definir)',
       updated_at = now()
 WHERE code = '1.1.3' AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET module_hint = 'Alto riesgo y pensión especial (por definir)',
       updated_at = now()
 WHERE code = '1.1.5' AND deleted_at IS NULL;

DROP POLICY IF EXISTS self_assessments_member_select ON sst.self_assessments;
CREATE POLICY self_assessments_member_select ON sst.self_assessments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS self_assessment_items_member_select ON sst.self_assessment_items;
CREATE POLICY self_assessment_items_member_select ON sst.self_assessment_items
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
  );

COMMIT;
