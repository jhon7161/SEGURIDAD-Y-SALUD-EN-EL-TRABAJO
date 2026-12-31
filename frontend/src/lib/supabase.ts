import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en frontend/.env.local',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // La sesión activa vive solo en esta pestaña: así se pueden abrir otras
    // cuentas en otras pestañas sin que se restauren automáticamente.
    storage: window.sessionStorage,
  },
});

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
if (import.meta.env.PROD && !configuredApiUrl) {
  throw new Error(
    'Falta VITE_API_URL en el build de producción del frontend.',
  );
}
export const apiUrl = (
  configuredApiUrl || 'http://localhost:3000'
).replace(/\/+$/, '');
