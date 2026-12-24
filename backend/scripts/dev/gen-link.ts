import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const env = fs.readFileSync(path.join(backendRoot, '.env.local'), 'utf8');
const envGet = (k: string) => {
  const l = env.split(/\r?\n/).reverse().find((x) => x.trim().startsWith(`${k}=`));
  if (!l) throw new Error(`Falta ${k}`);
  return l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
};
const SUPABASE_URL = envGet('SUPABASE_URL');
const SR = envGet('SUPABASE_SERVICE_ROLE_KEY');
const service = createClient(SUPABASE_URL, SR, { auth: { autoRefreshToken: false, persistSession: false } });

// Redirect por defecto = SITE_URL del proyecto. Cambia este valor si quieres otro.
const redirectTo = process.argv[2] || `${SUPABASE_URL}/auth/callback`;
const email = process.argv[3];
if (!email) {
  throw new Error('Uso: tsx scripts/dev/gen-link.ts [redirectTo] <email>');
}

const { data, error } = await service.auth.admin.generateLink({ type: 'recovery', email, redirectTo });
if (error) {
  console.log('FALLO:', error.message);
  process.exit(1);
}
console.log('=== ENLACE DE RECUPERACIÓN (un solo uso) ===');
console.log(data?.properties?.action_link);
console.log('redirect_to usado:', redirectTo);
console.log('============================================');
process.exit(0);
