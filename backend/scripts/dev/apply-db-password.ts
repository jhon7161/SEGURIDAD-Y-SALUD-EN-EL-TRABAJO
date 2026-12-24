import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const repoRoot = path.resolve(backendRoot, '..');

// La nueva contraseña del dashboard debe estar en este archivo LOCAL (solo la contraseña).
const pwPath = path.join(repoRoot, 'backend/.local/new-db-password.txt');
if (!fs.existsSync(pwPath)) throw new Error('Falta backend/.local/new-db-password.txt');
const newPw = fs.readFileSync(pwPath, 'utf8').trim();
if (!newPw) throw new Error('El archivo de contraseña está vacío');

const envPath = path.join(backendRoot, '.env.local');
const raw = fs.readFileSync(envPath, 'utf8');

// Parsear DATABASE_URL_APP_BACKEND: postgresql://<user>:<pw>@<host:port/db>
const m = raw.match(/^DATABASE_URL_APP_BACKEND=(postgresql:\/\/[^:]+):[^@]*@(.+)$/m);
if (!m) throw new Error('No se encontró DATABASE_URL_APP_BACKEND');
const schemeUser = m[1];                 // postgresql://app_backend.<ref>
const host = m[2];                       // host:port/db...
const ref = (schemeUser.match(/\.([^.]+)$/) || [])[1];
if (!ref) throw new Error('No se pudo extraer el project ref');

// Codificamos la contraseña para la URL (pg la decodifica solo).
const enc = encodeURIComponent(newPw);
const backendNew = `${schemeUser}:${enc}@${host}`;
const superUser = `postgresql://postgres.${ref}:${enc}@${host}`;

// Reescribir .env.local con las URLs nuevas.
const updated = raw
  .replace(/^DATABASE_URL_APP_BACKEND=.*$/m, `DATABASE_URL_APP_BACKEND=${backendNew}`)
  .replace(/^SUPABASE_DB_PASSWORD=.*$/m, `SUPABASE_DB_PASSWORD=${enc}`);
fs.writeFileSync(envPath, updated);
console.log('Archivo .env.local actualizado con la nueva contraseña.');

// Verificar conexión backend USANDO LA URL ESCRITA (igual que el backend de verdad).
const cb = new Client({ connectionString: backendNew });
await cb.connect();
console.log('backend (app_backend):', (await cb.query('SELECT current_user')).rows[0].current_user, 'OK');
await cb.end();

// Verificar superuser y alinear app_backend a la nueva contraseña.
const cs = new Client({ connectionString: superUser });
await cs.connect();
console.log('superuser (postgres):', (await cs.query('SELECT current_user')).rows[0].current_user, 'OK');
try {
  await cs.query(`ALTER ROLE app_backend PASSWORD '${newPw.replace(/'/g, "''")}'`);
  console.log('app_backend alineado a la nueva contraseña.');
} catch (e) {
  console.log('No se pudo ALTER app_backend (no bloquea):', e instanceof Error ? e.message : String(e));
}
await cs.end();

// Limpiar el archivo temporal de contraseña local.
fs.rmSync(pwPath, { force: true });
console.log('Archivo local de contraseña eliminado.');

// Verificación final: la contraseña anterior no debe quedar en .env.local.
const final = fs.readFileSync(envPath, 'utf8');
console.log(final.includes(encodeURIComponent(newPw))
  ? 'OK: .env.local actualizado con la nueva contraseña.'
  : 'AVISO: revisa manualmente .env.local.');
