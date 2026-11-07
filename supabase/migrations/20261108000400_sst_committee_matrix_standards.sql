-- ============================================================================
-- Comités: los integrantes vienen del módulo de comités y las actas se
-- registran en la matriz flexible del estándar.
-- ============================================================================
BEGIN;

UPDATE sst.standard_workspace_definitions
   SET required_fields = '{}'::text[],
       updated_at = now()
 WHERE standard_code IN ('1.1.6', '1.1.8');

COMMIT;
