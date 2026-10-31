-- ============================================================================
-- VAMOSTIO · Bloque 1 · 21 · Vistas públicas estrictamente de solo lectura
-- Supabase concede ALL por defecto en public a anon/authenticated. Las vistas
-- deben ser SELECT; nunca INSERT/UPDATE/DELETE/TRUNCATE.
-- ============================================================================
BEGIN;

REVOKE ALL ON public.tenant_pages, public.tenant_login, public.platform_pages,
  public.plans, public.plan_prices, public.plan_eligibility
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.tenant_pages, public.tenant_login, public.platform_pages,
  public.plans, public.plan_prices, public.plan_eligibility
  TO anon, authenticated, app_backend;

-- Objetos futuros creados por el rol de migración en public: solo lectura
-- anónima/autenticada. El backend conserva sus propios grants.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

COMMIT;
