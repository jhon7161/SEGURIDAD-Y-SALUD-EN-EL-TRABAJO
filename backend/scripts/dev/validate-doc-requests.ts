import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { Client } from 'pg';
import { loadDbUrls } from '../../test/integration/helpers.ts';

/**
 * Certifica la regla de negocio + cierre de ciclo: "usuarios normales solo POST
 * de documentos SOLICITADOS" y, al subir el documento, la solicitud pasa a
 * 'fulfilled' y queda vinculada (employee_documents.request_id). Siembra una
 * empresa con un usuario normal (site-scoped) y uno admin (tenant_wide),
 * creando los usuarios reales en Auth para cumplir FKs, y prueba como
 * app_backend:
 *   - normal sube 'id_copy' (solicitado)   -> PERMITIDO + ciclo cerrado
 *   - normal 2da vez 'id_copy' (sin solic.) -> DENEGADO
 *   - normal sube 'passport' (no solicit.) -> DENEGADO (trigger)
 *   - admin  sube 'passport' (no solicit.) -> PERMITIDO (control)
 *
 * La migración YA está aplicada en producción; aquí solo se aplica la
 * incremental (idempotente: función + trigger) y se limpian SOLO los datos de
 * prueba (DELETE del tenant de prueba). Nunca se borra la estructura real.
 */
const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const urls = loadDbUrls();
const ref = (urls.backend.match(/^postgresql:\/\/[^:]+?\.([^:]+):/) || [])[1]!;
const env = fs.readFileSync(path.join(backendRoot, '.env.local'), 'utf8');
const envGet = (k: string) => {
  const l = env.split(/\r?\n/).reverse().find((x) => x.trim().startsWith(`${k}=`));
  if (!l) throw new Error(`Falta ${k}`);
  return l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
};
const SUPABASE_URL = envGet('SUPABASE_URL');
const SR = envGet('SUPABASE_SERVICE_ROLE_KEY');

function toDirect(url: string): string {
  const m = url.match(/^postgresql:\/\/([^.]+)(?:\.[^:]+)?:([^@]+)@[^/]+(\/.*)?$/);
  return `postgresql://${m![1]}:${m![2]}@db.${ref}.supabase.co:5432${m![3] || '/postgres'}`;
}

const service = createClient(SUPABASE_URL, SR, { auth: { autoRefreshToken: false, persistSession: false } });
const pg = new Client({ connectionString: toDirect(urls.superuser), connectionTimeoutMillis: 20000 });
const app = new Client({ connectionString: toDirect(urls.backend), connectionTimeoutMillis: 20000 });

// Migración incremental (idempotente: CREATE OR REPLACE + DROP/CREATE TRIGGER).
// Garantiza que el cierre de ciclo esté presente sin recrear la tabla ya existente.
const migration = fs.readFileSync(
  path.join(backendRoot, '../supabase/migrations/20261025020100_document_requests_fulfill.sql'),
  'utf8',
);

const uNormalEmail = `docreq-norm-${Date.now()}@example.com`;
const uAdminEmail = `docreq-adm-${Date.now()}@example.com`;
const PW = 'TempPass123456!';
let uNormalId: string | null = null;
let uAdminId: string | null = null;
let T: string | null = null;

let result: string;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

try {
  await pg.connect();
  await app.connect();

  const { data: nU } = await service.auth.admin.createUser({ email: uNormalEmail, password: PW, email_confirm: true });
  const { data: aU } = await service.auth.admin.createUser({ email: uAdminEmail, password: PW, email_confirm: true });
  if (!nU) throw new Error('No se pudo crear el usuario normal');
  if (!aU) throw new Error('No se pudo crear el usuario administrador');
  uNormalId = nU.user.id;
  uAdminId = aU.user.id;

  await pg.query(migration); // incremental: función + trigger (idempotente)

  const S = crypto.randomUUID();
  const E = crypto.randomUUID();
  T = crypto.randomUUID();

  await pg.query(
    `INSERT INTO core.tenants (id, slug, legal_name, display_name, tax_id, status, risk_level)
     VALUES ($1, $2, 'DocReq Test', 'DR', 'TAX-DR', 'active', 'I')`,
    [T, `api-dr-${T.slice(0, 8)}`],
  );
  await pg.query(
    `INSERT INTO billing.subscriptions (tenant_id, plan_code, status, contracted_users, current_period_end)
     VALUES ($1, 'premium', 'active', 10, now() + interval '1 month')`,
    [T],
  );
  await pg.query(`INSERT INTO core.sites (id, tenant_id, code, name, is_main) VALUES ($1, $2, 'PRINCIPAL', 'Sede A', true)`, [S, T]);
  await pg.query(
    `INSERT INTO hr.employees (id, tenant_id, site_id, first_name, last_name, document_type, document_number, hire_date, user_id, created_by)
     VALUES ($1, $2, $3, 'Empleado', 'Normal', 'CC', 'DOC-1', now(), $4, $4)`,
    [E, T, S, uNormalId],
  );
  await pg.query(`INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status) VALUES ($1, $2, $3, 'Normal', 'active')`, [T, uNormalId, uNormalEmail]);
  await pg.query(`INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status) VALUES ($1, $2, $3, 'Admin', 'active')`, [T, uAdminId, uAdminEmail]);

  const M_NORM = (await pg.query(`SELECT id FROM core.memberships WHERE tenant_id=$1 AND user_id=$2`, [T, uNormalId])).rows[0].id;
  const M_ADMIN = (await pg.query(`SELECT id FROM core.memberships WHERE tenant_id=$1 AND user_id=$2`, [T, uAdminId])).rows[0].id;
  await pg.query(`INSERT INTO core.roles (tenant_id, code, name, description, scope) VALUES ($1, 'docreq_test', 'DocReq Test', 'rol prueba', 'site')`, [T]);
  const R = (await pg.query(`SELECT id FROM core.roles WHERE tenant_id=$1 AND code='docreq_test'`, [T])).rows[0].id;
  const ROLE_ADM = (await pg.query(`SELECT id FROM core.roles WHERE code='company_admin' AND tenant_id IS NULL AND deleted_at IS NULL LIMIT 1`)).rows[0].id;

  // Parte que exige contexto de plataforma (role_permissions y membership_roles):
  // debe ir en UNA transacción para que el GUC de contexto persista.
  await pg.query('BEGIN');
  await pg.query("SELECT app.set_platform_context('f0fe6c4d-c1eb-40cc-b225-d8689139e725','dr-seed')");
  await pg.query(`INSERT INTO core.role_permissions (role_id, permission_code) VALUES ($1, 'document.create')`, [R]);
  await pg.query(`INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id) VALUES ($1, $2, $3, $4)`, [T, M_NORM, R, S]);
  await pg.query(`INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id) VALUES ($1, $2, $3, NULL)`, [T, M_ADMIN, ROLE_ADM]);
  await pg.query('SELECT app.clear_context()');
  await pg.query('COMMIT');

  await pg.query(
    `INSERT INTO hr.document_requests (tenant_id, employee_id, requested_by, document_type, status)
     VALUES ($1, $2, $3, 'id_copy', 'pending')`,
    [T, E, uNormalId],
  );

  // ---- Pruebas como app_backend ----
  // 1) Usuario normal sube 'id_copy' (solicitado) -> PERMITIDO y cierra el ciclo.
  await app.query('BEGIN');
  await app.query('SELECT app.set_tenant_context($1,$2)', [T, uNormalId]);
  let normalRequestedOk = false;
  let cycleClosed = false;
  try {
    await app.query(
      `INSERT INTO hr.employee_documents (tenant_id, employee_id, document_type, file_name, storage_path, uploaded_by)
       VALUES ($1, $2, 'id_copy', 'id.pdf', $3, $4)`,
      [T, E, `${T}/${S}/id.pdf`, uNormalId],
    );
    const doc = (await app.query(
      `SELECT d.request_id, dr.status
         FROM hr.employee_documents d
         JOIN hr.document_requests dr ON dr.id = d.request_id
        WHERE d.document_type='id_copy' AND d.employee_id=$1`,
      [E],
    )).rows[0];
    normalRequestedOk = true;
    cycleClosed = !!doc && doc.status === 'fulfilled' && doc.request_id !== null;
  } catch (e) {
    console.log('  [normal id_copy] DENEGADO (inesperado):', errorMessage(e).split('\n')[0]);
  }
  await app.query('COMMIT'); // dejar el documento para la prueba 4

  // 4) Tras consumir la solicitud, otro 'id_copy' del mismo usuario -> DENEGADO.
  await app.query('BEGIN');
  await app.query('SELECT app.set_tenant_context($1,$2)', [T, uNormalId]);
  let secondAttemptDenied = false;
  try {
    await app.query(
      `INSERT INTO hr.employee_documents (tenant_id, employee_id, document_type, file_name, storage_path, uploaded_by)
       VALUES ($1, $2, 'id_copy', 'id2.pdf', $3, $4)`,
      [T, E, `${T}/${S}/id2.pdf`, uNormalId],
    );
    console.log('  [normal id_copy 2da vez] PERMITIDO (INESPERADO -> ciclo no cerrado)');
  } catch (e) {
    secondAttemptDenied = /document_not_requested/.test(errorMessage(e));
    console.log('  [normal id_copy 2da vez] DENEGADO ✓ (ciclo cerrado):', errorMessage(e).split('\n')[0]);
  }
  await app.query('ROLLBACK');

  // 2) Usuario normal sube 'passport' (NO solicitado) -> DENEGADO.
  await app.query('BEGIN');
  await app.query('SELECT app.set_tenant_context($1,$2)', [T, uNormalId]);
  let normalUnsolicitedDenied = false;
  try {
    await app.query(
      `INSERT INTO hr.employee_documents (tenant_id, employee_id, document_type, file_name, storage_path, uploaded_by)
       VALUES ($1, $2, 'passport', 'pp.pdf', $3, $4)`,
      [T, E, `${T}/${S}/pp.pdf`, uNormalId],
    );
    console.log('  [normal passport] PERMITIDO (INESPERADO -> vulnerabilidad)');
  } catch (e) {
    normalUnsolicitedDenied = /document_not_requested/.test(errorMessage(e));
    console.log('  [normal passport] DENEGADO ✓:', errorMessage(e).split('\n')[0]);
  }
  await app.query('ROLLBACK');

  // 3) Admin sube 'passport' (NO solicitado) -> PERMITIDO (control).
  await app.query('BEGIN');
  await app.query('SELECT app.set_tenant_context($1,$2)', [T, uAdminId]);
  let adminUnsolicitedOk = false;
  try {
    await app.query(
      `INSERT INTO hr.employee_documents (tenant_id, employee_id, document_type, file_name, storage_path, uploaded_by)
       VALUES ($1, $2, 'passport', 'pp2.pdf', $3, $4)`,
      [T, E, `${T}/${S}/pp2.pdf`, uAdminId],
    );
    const n = (await app.query(`SELECT count(*)::int n FROM hr.employee_documents WHERE document_type='passport' AND employee_id=$1`, [E])).rows[0].n;
    adminUnsolicitedOk = n === 1;
  } catch (e) {
    console.log('  [admin passport] DENEGADO (inesperado):', errorMessage(e).split('\n')[0]);
  }
  await app.query('ROLLBACK');

  result = (normalRequestedOk && cycleClosed && secondAttemptDenied && normalUnsolicitedDenied && adminUnsolicitedOk)
    ? 'CERTIFICADO: usuario normal solo POST de documentos solicitados; ciclo cerrado; admin libre.'
    : 'FALLO: la regla no se cumple.';
  console.log('\n--- RESULTADOS ---');
  console.log('  Normal sube SOLICITADO (id_copy) :', normalRequestedOk ? 'PERMITIDO ✓' : 'DENEGADO ✗');
  console.log('  Ciclo cerrado (fulfilled + request_id):', cycleClosed ? 'SÍ ✓' : 'NO ✗');
  console.log('  Normal 2da vez (sin solicitud)    :', secondAttemptDenied ? 'DENEGADO ✓' : 'PERMITIDO ✗');
  console.log('  Normal sube NO solicitado (passp):', normalUnsolicitedDenied ? 'DENEGADO ✓' : 'PERMITIDO ✗');
  console.log('  Admin  sube NO solicitado (passp):', adminUnsolicitedOk ? 'PERMITIDO ✓' : 'DENEGADO ✗');
} catch (e) {
  result = 'ERROR: ' + errorMessage(e).split('\n')[0];
} finally {
  try { await app.query('ROLLBACK').catch(() => undefined); } catch { /* cierra tx abierta si la hubo */ }
  try {
    // La migración es PERMANENTE en producción: solo se borran los DATOS de prueba
    // (el DELETE CASCADE del tenant de prueba elimina employees, document_requests,
    // documents, memberships, roles, etc. sembrados). Nunca se toca la estructura.
    if (T) {
      await pg.query('DELETE FROM core.tenants WHERE id = $1', [T]);
    }
  } catch (e) {
    console.log('  [cleanup] aviso:', errorMessage(e).split('\n')[0]);
  }
  await pg.end();
  await app.end();
  try { if (uNormalId) await service.auth.admin.deleteUser(uNormalId).catch(() => undefined); } catch { /* limpieza best-effort */ }
  try { if (uAdminId) await service.auth.admin.deleteUser(uAdminId).catch(() => undefined); } catch { /* limpieza best-effort */ }
}
console.log('\n=== VALIDACIÓN DOCUMENT_REQUESTS ===');
console.log('  ' + result);
process.exit(result.startsWith('CERTIFICADO') ? 0 : 1);
