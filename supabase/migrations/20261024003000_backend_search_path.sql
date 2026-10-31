-- ============================================================================
-- VAMOSTIO · Bloque 1 · 30 · search_path explícito del backend
-- Fija un search_path determinista para app_backend de modo que citext y los
-- operadores trigram (ahora en `extensions`) resuelvan siempre, sin depender
-- del default de la instancia ni de esquemas bajo control del cliente.
-- ============================================================================
BEGIN;

ALTER ROLE app_backend SET search_path =
  extensions, public, app, core, billing, hr, sst, audit;

COMMIT;
