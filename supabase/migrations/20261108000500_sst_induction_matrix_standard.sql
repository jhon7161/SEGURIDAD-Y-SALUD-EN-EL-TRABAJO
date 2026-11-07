-- ============================================================================
-- Inducción y reinducción: el estándar se sustenta con cursos, cuestionarios
-- y certificados del módulo de inducción, no con un formulario de texto.
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code = '1.2.2';

COMMIT;
