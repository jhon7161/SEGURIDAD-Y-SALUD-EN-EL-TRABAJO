-- ============================================================================
-- Reporte AT/EL: matriz de eventos y filtro de soportes FURAT/FUREL
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code = '3.2.1';

COMMIT;
