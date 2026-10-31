-- ============================================================================
-- VAMOSTIO · Bloque 1 · 23 · Hook de Auth: envolver los claims en `claims`
-- Supabase Auth exige que el hook devuelva {"claims": {...}}. La función
-- interna app.custom_access_token_hook construye el objeto de claims; el
-- wrapper público es el que se configura en Auth y debe envolverlo.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object('claims', app.custom_access_token_hook(event));
$$;

COMMENT ON FUNCTION public.custom_access_token_hook(jsonb) IS
  'Hook de Supabase Auth. Devuelve {"claims": {...}} con tenant, roles, permisos, sedes y estado de cobro.';

COMMIT;
