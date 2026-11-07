-- ============================================================================
-- Salud ocupacional: evaluaciones y restricciones se muestran desde el módulo
-- EMO, no desde un formulario de texto.
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code IN ('3.1.4', '3.1.6');

COMMIT;
