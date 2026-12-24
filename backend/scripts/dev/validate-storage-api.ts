import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { Client } from 'pg';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const raw = fs.readFileSync(path.join(backendRoot, '.env.local'), 'utf8');
const get = (k: string) => {
  const l = raw.split(/\r?\n/).reverse().find((x) => x.trim().startsWith(`${k}=`));
  if (!l) throw new Error(`Falta ${k} en .env.local`);
  return l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
};

const SUPABASE_URL = get('SUPABASE_URL');
const ANON = get('SUPABASE_ANON_KEY');
const SR = get('SUPABASE_SERVICE_ROLE_KEY');
const DB_PW = get('SUPABASE_DB_PASSWORD');
const ref = (SUPABASE_URL.match(/https:\/\/([^.]+)\./) || [])[1];
if (!ref) throw new Error('No se pudo extraer el project ref de SUPABASE_URL');

const service = createClient(SUPABASE_URL, SR, { auth: { autoRefreshToken: false, persistSession: false } });
const anon = createClient(SUPABASE_URL, ANON);
const pg = new Client({
  connectionString: `postgresql://postgres:${encodeURIComponent(DB_PW)}@db.${ref}.supabase.co:5432/postgres`,
  connectionTimeoutMillis: 20000,
});

const tenantA = crypto.randomUUID();
const siteA = crypto.randomUUID();
const email = `storage-api-${Date.now()}@example.com`;
const password = 'TempPass123456!';

let userId: string | null = null;
let pathOwn: string | null = null;
let ownOk = false;
let otherDenied = false;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

try {
  await pg.connect();
  // Todo el sembrado va en UNA transacción: set_platform_context usa un GUC de
  // transacción, así que debe vivir en la misma tx que el INSERT de membership_roles.
  await pg.query('BEGIN');

  // 1) Usuario real en Auth (service_role).
  const { data: u, error: ue } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (ue) throw ue;
  if (!u) throw new Error('No se pudo crear el usuario de prueba en Auth');
  userId = u.user.id;
  console.log('Usuario de prueba creado en Auth:', userId);

  // 2) Empresa A + SUSCRIPCIÓN activa (requerida por trg de site) + sede + membresía company_admin.
  await pg.query(
    `INSERT INTO core.tenants (id, slug, legal_name, display_name, tax_id, status, risk_level)
     VALUES ($1, $2, 'API Test', 'API', 'TAX-A', 'active', 'I')`,
    [tenantA, `api-${tenantA.slice(0, 8)}`],
  );
  // Suscripción activa: el trigger app.enforce_site_plan_limits la exige para crear sedes.
  await pg.query(
    `INSERT INTO billing.subscriptions (tenant_id, plan_code, status, contracted_users, current_period_end)
     VALUES ($1, 'premium', 'active', 10, now() + interval '1 month')`,
    [tenantA],
  );
  await pg.query(
    `INSERT INTO core.sites (id, tenant_id, code, name, is_main) VALUES ($1, $2, 'PRINCIPAL', 'Sede A', true)`,
    [siteA, tenantA],
  );
  await pg.query(
    `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status) VALUES ($1, $2, $3, 'API User', 'active')`,
    [tenantA, userId, email],
  );
  const role = (await pg.query(
    `SELECT id FROM core.roles WHERE code='company_admin' AND tenant_id IS NULL AND deleted_at IS NULL LIMIT 1`,
  )).rows[0].id;
  await pg.query("SELECT app.set_platform_context('f0fe6c4d-c1eb-40cc-b225-d8689139e725','api-seed')");
  await pg.query(
    `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
     SELECT $1, m.id, $2, NULL FROM core.memberships m WHERE m.tenant_id=$1 AND m.user_id=$3`,
    [tenantA, role, userId],
  );
  await pg.query('SELECT app.clear_context()');
  await pg.query('COMMIT');
  console.log('Empresa A (con suscripción activa) y membresía company_admin sembradas.');

  // 3) Login -> custom_access_token_hook inyecta tenant_id/permissions en el JWT.
  const { data: sess, error: le } = await anon.auth.signInWithPassword({ email, password });
  if (le) throw le;
  if (!sess) throw new Error('El login no devolvió una sesión');
  const token = sess.session.access_token;
  console.log('Login OK: JWT obtenido (claims inyectados por custom_access_token_hook).');

  // CRÍTICO: para que el Storage API evalúe RLS con el JWT del USUARIO (auth.jwt()),
  // el cliente debe enviar ese JWT como Bearer. Pasar el JWT como "key" fuerza a
  // supabase-js a usarlo en TODAS las requests (auth Y storage). Usar la anon key
  // + accessToken en auth NO lo propaga al Storage client.
  const authed = createClient(SUPABASE_URL, token, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const body = new Uint8Array([1, 2, 3, 4]);
  pathOwn = `${tenantA}/${siteA}/api-test.pdf`;
  const otherTenant = crypto.randomUUID();
  const pathOther = `${otherTenant}/${siteA}/api-test.pdf`;

  try {
    const { error } = await authed.storage.from('contracts').upload(pathOwn, body, { contentType: 'application/pdf', upsert: true });
    ownOk = !error;
    console.log('Upload PROPIO (tenant A):', error ? 'FALLÓ -> ' + error.message : 'PERMITIDO ✓');
  } catch (e) {
    console.log('Upload PROPIO excepción:', errorMessage(e));
  }

  try {
    const { error } = await authed.storage.from('contracts').upload(pathOther, body, { contentType: 'application/pdf', upsert: true });
    otherDenied = !!error;
    console.log('Upload AJENO (otro tenant):', error ? 'DENEGADO ✓ -> ' + error.message : 'PERMITIDO ✗ VULNERABILIDAD');
  } catch (e) {
    otherDenied = true;
    console.log('Upload AJENO excepción (denegado) ✓ ->', errorMessage(e));
  }
} catch (e) {
  console.log('ERROR durante la preparación:', errorMessage(e).split('\n')[0]);
} finally {
  // Limpieza (service_role bypasea RLS). Siempre, para no dejar rastro.
  try { if (pathOwn) await service.storage.from('contracts').remove([pathOwn]).catch(() => undefined); } catch { /* limpieza best-effort */ }
  try { if (userId) await service.auth.admin.deleteUser(userId).catch(() => undefined); } catch { /* limpieza best-effort */ }
  try { await pg.query('ROLLBACK').catch(() => undefined); } catch { /* cierra tx abierta si la hubo */ }
  try { await pg.query('DELETE FROM core.tenants WHERE id=$1', [tenantA]).catch(() => undefined); } catch { /* limpieza best-effort */ }
  try { await pg.end().catch(() => undefined); } catch { /* cierre best-effort */ }
}

console.log('\n=== RESULTADO Storage vía API de Supabase ===');
console.log('  Propio permitido :', ownOk ? 'SÍ' : 'NO');
console.log('  Ajeno denegado   :', otherDenied ? 'SÍ' : 'NO');
console.log(ownOk && otherDenied
  ? '  => Aislamiento de Storage CERTIFICADO vía API (flujo real del frontend).'
  : '  => REVISAR: el aislamiento de Storage NO se cumple en la API.');
process.exit(ownOk && otherDenied ? 0 : 1);
