import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

/**
 * Cliente de Supabase con la SERVICE ROLE KEY (privilegios de administrador).
 * Solo se usa del lado del servidor, NUNCA se expone al frontend.
 * Permite operar la Auth admin API (invitar usuarios, generar enlaces de
 * recuperación) y así enviar correos con la plantilla de Supabase.
 *
 * Si no está configurada SUPABASE_SERVICE_ROLE_KEY, getSupabaseAdmin() retorna
 * null y el envío se omite (best-effort) sin romper la creación de empresas.
 */
let cached: SupabaseClient | null = null;
let cachedNull = false;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (cached) return cached;
  if (cachedNull) return null;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    cachedNull = true;
    return null;
  }
  cached = createClient(
    env.SUPABASE_URL.replace(/\/+$/, ''),
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
  return cached;
}
