-- ============================================================================
-- VAMOSTIO · Bloque 1 · 29 · Extensiones fuera de public
-- Mueve citext, pg_trgm, btree_gist y unaccent al esquema `extensions`, que
-- Supabase ya mantiene y ya está en el search_path predeterminado del backend.
-- Esto reduce la superficie expuesta por `public` sin cambiar la resolución.
-- ============================================================================
BEGIN;

ALTER EXTENSION citext    SET SCHEMA extensions;
ALTER EXTENSION pg_trgm   SET SCHEMA extensions;
ALTER EXTENSION btree_gist SET SCHEMA extensions;
ALTER EXTENSION unaccent  SET SCHEMA extensions;

COMMIT;
