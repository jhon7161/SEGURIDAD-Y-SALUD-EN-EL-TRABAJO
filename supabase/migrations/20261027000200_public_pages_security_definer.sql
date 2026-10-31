-- Funciones SECURITY DEFINER para que los endpoints públicos puedan leer
-- las vistas public.tenant_pages / public.tenant_login / public.platform_pages
-- sin contexto de tenant ni de plataforma (bypass RLS).

CREATE OR REPLACE FUNCTION app.get_public_tenant_page(p_slug text)
RETURNS TABLE (
  slug text,
  title text,
  description text,
  content jsonb,
  seo jsonb,
  published_at timestamptz,
  display_name text,
  logo_url text,
  primary_color text,
  city text,
  department text,
  branding jsonb,
  contact jsonb,
  social jsonb,
  login_message text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT slug, title, description, content, seo, published_at,
         display_name, logo_url, primary_color, city, department,
         branding, contact, social, login_message
    FROM public.tenant_pages
   WHERE slug = p_slug
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION app.get_public_tenant_page(text) TO app_backend;

CREATE OR REPLACE FUNCTION app.get_public_tenant_login(p_slug text)
RETURNS TABLE (
  slug text,
  display_name text,
  logo_url text,
  primary_color text,
  status text,
  branding jsonb,
  login_message text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT slug, display_name, logo_url, primary_color, status,
         branding, login_message
    FROM public.tenant_login
   WHERE slug = p_slug
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION app.get_public_tenant_login(text) TO app_backend;

CREATE OR REPLACE FUNCTION app.get_public_platform_page(p_slug text)
RETURNS TABLE (
  slug text,
  title text,
  description text,
  content jsonb,
  seo jsonb,
  published_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT slug, title, description, content, seo, published_at
    FROM public.platform_pages
   WHERE slug = p_slug
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION app.get_public_platform_page(text) TO app_backend;
