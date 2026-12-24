import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { loadDbUrls } from '../../test/integration/helpers.ts';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

/**
 * Valida supabase/tests/rls-isolation.sql contra el proyecto REAL usando la
 * CONEXIÓN DIRECTA (db.<ref>.supabase.co:5432), no el pooler. En la directa
 * SET ROLE/RESET ROLE SÍ están permitidos, así que el script corre fielmente
 * igual que cuando tú lo ejecutas con psql. El pooler las prohíbe y colgaba.
 */
const urls = loadDbUrls();
const ref = (urls.backend.match(/^postgresql:\/\/[^:]+\.([^:]+):/) || [])[1];
if (!ref) throw new Error('No se pudo extraer el project ref');

// Convertir la URL del pooler a la conexión directa:
//  - host  : aws-0-...pooler.supabase.com -> db.<ref>.supabase.co
//  - puerto: 5432 (igual)
//  - usuario: postgres.<ref> / app_backend.<ref> -> postgres / app_backend
function toDirect(url: string): string {
  const m = url.match(/^postgresql:\/\/([^.]+)(?:\.[^:]+)?:([^@]+)@[^/]+(\/.*)?$/);
  if (!m) throw new Error('No se pudo parsear la URL: ' + url);
  const user = m[1];
  const pw = m[2];
  const db = m[3] || '/postgres';
  return `postgresql://${user}:${pw}@db.${ref}.supabase.co:5432${db}`;
}

const superDirect = toDirect(urls.superuser);
const backendDirect = toDirect(urls.backend);

const sql = fs.readFileSync(
  path.join(backendRoot, '../supabase/tests/rls-isolation.sql'),
  'utf8',
);
const chunks = sql.split(/\n--;SPLIT\n/).map((s) => s.trim()).filter(Boolean);

const roleIdx = chunks.findIndex((c) => c.includes('SET ROLE app_backend;'));
const seedChunks = chunks.slice(0, roleIdx);
const testChunks = chunks.slice(roleIdx);

const pg = new Client({ connectionString: superDirect, connectionTimeoutMillis: 20000 });
const app = new Client({ connectionString: backendDirect, connectionTimeoutMillis: 20000 });

const notices: string[] = [];
const onNotice = (msg: { message?: string }) =>
  notices.push((msg.message ?? String(msg)).toString());
app.on('notice', onNotice);
pg.on('notice', onNotice);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function run(client: Client, chunk: string, label: string) {
  try {
    const res = await client.query(chunk);
    if (res && Array.isArray(res.rows) && res.rows.length) {
      for (const row of res.rows) console.log(`  [${res.command}] ${Object.values(row).join(' | ')}`);
    }
  } catch (e) {
    if (chunk.includes('DROP TABLE IF EXISTS public._rls_iso')) return;
    console.log(`!!! ERROR (${label}):\n${chunk}\n  -> ${errorMessage(e)}\n`);
    throw e;
  }
}

let failed = false;
try {
  console.log('Conectando a conexión directa (db.' + ref + '.supabase.co:5432)...');
  await pg.connect();
  await app.connect();
  console.log('  -> conexiones OK (postgres + app_backend).');

  // Limpieza idempotente de residuos de corridas previas.
  await pg.query(`
    DROP TABLE IF EXISTS public._rls_iso;
    DELETE FROM auth.users WHERE email LIKE 'rls-%@example.com';
    DELETE FROM core.tenants WHERE slug LIKE 'rls-%';
  `);

  console.log(`\nSembrado como dueño (${seedChunks.length} lotes)...`);
  await pg.query('BEGIN');
  for (const c of seedChunks) await run(pg, c, 'seed');
  await pg.query('COMMIT');

  console.log(`\nPruebas de RLS como app_backend (${testChunks.length} lotes)...\n`);
  let target: Client = app;
  let pgOpen = false;
  let idx = roleIdx;
  await app.query('BEGIN');
  for (const c of testChunks) {
    process.stdout.write(`  ...lote ${++idx}: ${c.split('\n')[0].slice(0, 50)}\n`);
    if (c.includes('RESET ROLE')) target = pg;
    if (target === pg && !pgOpen) { await pg.query('BEGIN'); pgOpen = true; }
    await run(target, c, target === pg ? 'storage(pg)' : 'test');
  }
  await app.query('ROLLBACK');

  console.log('\n--- NOTICES (DENEGADO / PERMITIDO) ---');
  for (const n of notices) console.log('  • ' + n);

  console.log('\nLimpiando datos de prueba...');
  await pg.query('DROP TABLE IF EXISTS public._rls_iso');
  await pg.query(`
    DELETE FROM auth.users WHERE email LIKE 'rls-%@example.com';
    DELETE FROM core.tenants WHERE slug LIKE 'rls-%';
  `);
  console.log('OK. Validación completa.');
} catch (e) {
  failed = true;
  console.error('VALIDACIÓN FALLÓ:', errorMessage(e));
} finally {
  try { await pg.end(); } catch { /* cierre best-effort */ }
  try { await app.end(); } catch { /* cierre best-effort */ }
  process.exit(failed ? 1 : 0);
}
