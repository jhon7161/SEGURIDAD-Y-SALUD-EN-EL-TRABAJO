-- ============================================================================
-- VAMOSTIO · Bloque 1 · 15 · Vistas públicas mínimas
-- Las vistas son la única superficie de lectura anónima. No exponen ids,
-- colaboradores, contratos, nómina ni datos internos de la empresa.
-- ============================================================================
BEGIN;

CREATE OR REPLACE VIEW public.tenant_pages
WITH (security_barrier = true) AS
SELECT
  pp.slug,
  pp.title,
  pp.description,
  pp.content,
  pp.seo,
  pp.published_at,
  t.display_name,
  COALESCE(t.logo_url, s.branding ->> 'logo_url') AS logo_url,
  COALESCE(t.primary_color, s.branding ->> 'primary_color') AS primary_color,
  t.city,
  t.department,
  s.branding,
  s.contact,
  s.social,
  s.login_message
FROM core.public_pages pp
JOIN core.tenants t ON t.id = pp.tenant_id
LEFT JOIN core.tenant_settings s ON s.tenant_id = t.id
WHERE pp.status = 'published'
  AND t.status IN ('onboarding', 'active')
  AND t.deleted_at IS NULL;

COMMENT ON VIEW public.tenant_pages IS
  'Página pública publicada de cada empresa. No expone identificadores ni datos laborales.';

CREATE OR REPLACE VIEW public.tenant_login
WITH (security_barrier = true) AS
SELECT
  t.slug,
  t.display_name,
  COALESCE(t.logo_url, s.branding ->> 'logo_url') AS logo_url,
  COALESCE(t.primary_color, s.branding ->> 'primary_color') AS primary_color,
  t.status::text AS status,
  s.branding,
  s.login_message
FROM core.tenants t
LEFT JOIN core.tenant_settings s ON s.tenant_id = t.id
WHERE t.status IN ('onboarding', 'active')
  AND t.deleted_at IS NULL;

COMMENT ON VIEW public.tenant_login IS
  'Datos de marca para la página de acceso de una empresa, resuelta por slug.';

CREATE OR REPLACE VIEW public.platform_pages
WITH (security_barrier = true) AS
SELECT
  slug,
  title,
  description,
  content,
  seo,
  published_at
FROM core.platform_pages
WHERE status = 'published';

COMMENT ON VIEW public.platform_pages IS
  'Páginas públicas de la plataforma (por ejemplo, inicio y términos).';

CREATE OR REPLACE VIEW public.plans
WITH (security_barrier = true) AS
SELECT
  code::text AS code,
  name,
  description,
  standards_count
FROM billing.plans
WHERE is_active;

COMMENT ON VIEW public.plans IS
  'Catálogo público de planes activos.';

CREATE OR REPLACE VIEW public.plan_prices
WITH (security_barrier = true) AS
SELECT
  pp.plan_code::text AS plan_code,
  pp.min_users,
  pp.max_users,
  pp.monthly_price_cop,
  pp.annual_price_cop
FROM billing.plan_prices pp
JOIN billing.plans p ON p.code = pp.plan_code AND p.is_active
WHERE pp.is_active;

COMMENT ON VIEW public.plan_prices IS
  'Tramos públicos de precio por licencias contratadas.';

CREATE OR REPLACE VIEW public.plan_eligibility
WITH (security_barrier = true) AS
SELECT
  e.plan_code::text AS plan_code,
  e.min_workers,
  e.max_workers,
  e.risk_levels::text[] AS risk_levels,
  e.standards_count
FROM billing.plan_eligibility e
JOIN billing.plans p ON p.code = e.plan_code AND p.is_active
WHERE e.is_active;

COMMENT ON VIEW public.plan_eligibility IS
  'Tabla legal pública de elegibilidad por trabajadores y riesgo.';

GRANT SELECT ON public.tenant_pages, public.tenant_login, public.platform_pages,
  public.plans, public.plan_prices, public.plan_eligibility
  TO anon, authenticated, app_backend;

COMMIT;
