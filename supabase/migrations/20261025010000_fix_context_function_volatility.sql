-- ============================================================================
-- VAMOSTIO · Bloque 1 · 33 · Volatilidad correcta para funciones de contexto
-- ============================================================================
-- Las funciones de contexto de sesión (app.current_tenant_id, current_user_id,
-- has_permission, has_tenant_wide_access, is_site_accessible, tenant_write_allowed,
-- etc.) leen GUCs de transacción (current_setting). Un GUC NO es estable a lo
-- largo de la consulta: puede cambiar entre ejecuciones y, sobre todo, entre
-- transacciones en un pooler de transacciones (PgBouncer). Marcarlas STABLE
-- induce a el planificador de PostgreSQL a tratar su resultado como constante y
-- a cachear planes de RLS incorrectos: en el pooler de transacciones esto
-- produce fallos intermitentes de tipo "new row violates row-level security
-- policy" (o planes que omiten el nodo RLS en EXPLAIN pero lo aplican en
-- ejecución). Al ser VOLATILE se fuerza la re-evaluación por fila/ejecución y
-- se elimina la cache de planes defectuosa. No cambia la semántica de negocio.
BEGIN;

ALTER FUNCTION app.current_tenant_id() VOLATILE;
ALTER FUNCTION app.current_user_id() VOLATILE;
ALTER FUNCTION app.current_membership_id() VOLATILE;
ALTER FUNCTION app.current_site_ids() VOLATILE;
ALTER FUNCTION app.current_permissions() VOLATILE;
ALTER FUNCTION app.current_request_id() VOLATILE;

ALTER FUNCTION app.has_permission(text) VOLATILE;
ALTER FUNCTION app.has_site_permission(text, uuid) VOLATILE;
ALTER FUNCTION app.has_tenant_wide_access() VOLATILE;
ALTER FUNCTION app.is_site_accessible(uuid) VOLATILE;
ALTER FUNCTION app.tenant_write_allowed(uuid) VOLATILE;

-- También usadas en políticas RLS (plataforma) y leen GUCs de contexto.
ALTER FUNCTION app.is_platform_admin() VOLATILE;
ALTER FUNCTION app.is_company_admin() VOLATILE;

COMMIT;
