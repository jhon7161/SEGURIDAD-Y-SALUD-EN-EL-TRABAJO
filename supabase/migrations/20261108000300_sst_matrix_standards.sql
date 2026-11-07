-- ============================================================================
-- Estándares que ahora se diligencian con matriz flexible
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code IN (
   '1.2.1',
   '2.4.1',
   '2.5.1',
   '2.7.1',
   '3.1.3',
   '3.1.9',
   '3.3.1'
 );

COMMIT;
