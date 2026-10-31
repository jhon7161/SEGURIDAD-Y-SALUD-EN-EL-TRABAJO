-- ============================================================================
-- VAMOSTIO · Bloque 1 · 19 · Limpieza de helpers temporales de pruebas
-- Los helpers se crearon para verificar RLS y nunca deben quedar expuestos.
-- ============================================================================
BEGIN;

SET LOCAL ROLE app_backend;
DROP FUNCTION IF EXISTS public.test_tenant_visibility(uuid, uuid);
DROP FUNCTION IF EXISTS public.test_platform_visibility(uuid);
RESET ROLE;

REVOKE CREATE ON SCHEMA public FROM app_backend;

COMMIT;
