-- ============================================================================
-- VAMOSTIO · Bloque 1 · 13 · Rol de backend, grants y cierre de superficies
-- app_backend NO es superusuario, NO hereda roles y NO puede saltar RLS.
-- La contraseña se configura después, fuera de las migraciones, y se guarda
-- únicamente en el .env local del backend.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Rol de conexión del backend
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_backend') THEN
    CREATE ROLE app_backend
      LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSE
    ALTER ROLE app_backend
      LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

GRANT CONNECT ON DATABASE postgres TO app_backend;

-- ---------------------------------------------------------------------------
-- Cerrar el acceso directo de anon/authenticated a los esquemas de negocio.
-- La Data API está deshabilitada; estas revocaciones son una segunda barrera.
-- ---------------------------------------------------------------------------
REVOKE ALL ON SCHEMA core, billing, hr, sst, audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA app FROM PUBLIC, anon, authenticated;

REVOKE ALL ON ALL TABLES IN SCHEMA core, billing, hr, sst, audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA core, billing, hr, sst, audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA core, billing, hr, sst, audit, app, public TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA core, billing, hr, sst, audit TO app_backend;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA core, billing, hr, sst, audit TO app_backend;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO app_backend;

-- Storage necesita comprobar si el JWT pertenece a un superadministrador.
GRANT USAGE ON SCHEMA app TO authenticated;
GRANT EXECUTE ON FUNCTION app.is_platform_admin() TO authenticated;

-- El hook de Auth se configura desde el dashboard y solo lo ejecuta el rol de Auth.
REVOKE ALL ON FUNCTION public.custom_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA app TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.custom_access_token_hook(jsonb) TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION app.custom_access_token_hook(jsonb) TO supabase_auth_admin;

-- Objetos futuros creados por el rol de migración.
ALTER DEFAULT PRIVILEGES IN SCHEMA core    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA billing GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA hr      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA sst     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA audit   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;

ALTER DEFAULT PRIVILEGES IN SCHEMA core    GRANT USAGE, SELECT ON SEQUENCES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA billing GRANT USAGE, SELECT ON SEQUENCES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA hr      GRANT USAGE, SELECT ON SEQUENCES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA sst     GRANT USAGE, SELECT ON SEQUENCES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA audit   GRANT USAGE, SELECT ON SEQUENCES TO app_backend;

ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT EXECUTE ON FUNCTIONS TO app_backend;

COMMIT;
