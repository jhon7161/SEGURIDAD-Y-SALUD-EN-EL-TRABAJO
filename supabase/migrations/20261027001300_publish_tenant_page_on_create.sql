-- La página pública de la empresa se crea publicada para que el portal
-- /empresa/<slug> esté disponible desde el primer momento.

CREATE OR REPLACE FUNCTION app.on_tenant_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO core.tenant_settings (
    tenant_id, branding, contact, social, login_message
  ) VALUES (
    NEW.id,
    jsonb_build_object(
      'logo_url', NEW.logo_url,
      'primary_color', NEW.primary_color
    ),
    jsonb_build_object(
      'email', NEW.email,
      'phone', NEW.phone,
      'address', NEW.address,
      'city', NEW.city,
      'department', NEW.department
    ),
    '{}'::jsonb,
    'Bienvenido a ' || NEW.display_name
  )
  ON CONFLICT (tenant_id) DO NOTHING;

  INSERT INTO core.public_pages (
    tenant_id, slug, title, description, content, status, published_at, created_by
  ) VALUES (
    NEW.id,
    NEW.slug,
    NEW.display_name,
    'Página oficial de ' || NEW.display_name,
    jsonb_build_object(
      'hero', jsonb_build_object(
        'title', NEW.display_name,
        'subtitle', 'Seguridad y salud en el trabajo',
        'image', NULL
      ),
      'about', '',
      'services', '[]'::jsonb,
      'contact', jsonb_build_object(
        'email', NEW.email,
        'phone', NEW.phone,
        'address', NEW.address,
        'city', NEW.city
      ),
      'cta', jsonb_build_object('label', 'Ingresar', 'url', '/login')
    ),
    'published',
    now(),
    NEW.created_by
  )
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN NEW;
END;
$$;
