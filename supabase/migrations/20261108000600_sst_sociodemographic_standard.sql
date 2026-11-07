-- ============================================================================
-- Diagnóstico sociodemográfico: se sustenta con datos agregados, no con un
-- formulario de texto por trabajador.
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code = '3.1.1';

COMMIT;
