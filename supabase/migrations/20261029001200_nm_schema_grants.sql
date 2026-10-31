-- ============================================================================
-- VAMOSTIO · Permisos del esquema nm para el rol de aplicación
-- El esquema nm se creó sin GRANT USAGE, lo que impedía insertar turnos.
-- ============================================================================
BEGIN;

GRANT USAGE ON SCHEMA nm TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA nm TO app_backend;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA nm TO app_backend;

ALTER DEFAULT PRIVILEGES IN SCHEMA nm
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_backend;
ALTER DEFAULT PRIVILEGES IN SCHEMA nm
  GRANT USAGE, SELECT ON SEQUENCES TO app_backend;

COMMIT;
