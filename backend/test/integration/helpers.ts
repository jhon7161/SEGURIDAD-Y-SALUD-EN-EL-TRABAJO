import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

export interface DbUrls {
  backend: string;
  superuser: string;
}

/**
 * Lee la configuración de base de datos desde backend/.env.local y, si una
 * clave no existe allí, desde variables de entorno. En CI las variables llegan
 * por secretos y no se escribe ningún archivo con credenciales. Se prioriza el
 * archivo local porque `test/setup.ts` define valores ficticios para unitarias.
 * - `backend`: rol app_backend (RLS activo, NOBYPASSRLS).
 * - `superuser`: rol postgres con el project ref en el usuario (requerido por el pooler).
 */
export function loadDbUrls(): DbUrls {
  if (process.env.SST_CI_LOCAL === '1') {
    const db = new URL(process.env.DATABASE_URL_APP_BACKEND ?? '');
    if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted' ||
        process.env.SUPABASE_URL !== 'http://127.0.0.1:54321' || db.protocol !== 'postgresql:' ||
        db.host !== '127.0.0.1:54322' || db.username !== 'app_backend' ||
        db.pathname !== '/postgres' || db.search || db.hash || !process.env.SUPABASE_DB_PASSWORD) {
      throw new Error('La integración temporal solo puede usar Supabase local de CI.');
    }
    const backend = db.href;
    db.username = 'postgres';
    db.password = process.env.SUPABASE_DB_PASSWORD;
    return { backend, superuser: db.href };
  }
  const envPath = path.join(backendRoot, '.env.local');
  const raw = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const get = (key: string): string => {
    const line = raw
      .split(/\r?\n/)
      .reverse()
      .find((l) => l.trim().startsWith(`${key}=`));
    if (line) {
      return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
    }
    const fromEnv = process.env[key];
    if (fromEnv && fromEnv.trim()) return fromEnv.trim();
    throw new Error(
      `Falta ${key}: defínelo en backend/.env.local o en el entorno`,
    );
  };

  const backend = get('DATABASE_URL_APP_BACKEND');
  const dbUrl = new URL(backend);
  if (decodeURIComponent(dbUrl.username).toLowerCase().endsWith('.rsvxxzleljbnczsmplrw') ||
      dbUrl.hostname === 'db.rsvxxzleljbnczsmplrw.supabase.co') {
    throw new Error('Las pruebas multiempresa requieren una base aislada. SSTOPENCODE está excluido.');
  }
  const ref = projectRef(backend);
  if (ref === 'twcxbdyquhzjwvdbzvqc' || dbUrl.protocol !== 'postgresql:' ||
      dbUrl.username !== 'app_backend.' + ref || !dbUrl.hostname.endsWith('.pooler.supabase.com') ||
      dbUrl.search || dbUrl.hash || new URL(get('SUPABASE_URL')).origin !== 'https://' + ref + '.supabase.co') {
    throw new Error('La API y la base deben pertenecer al mismo proyecto exclusivo de pruebas.');
  }
  const password = get('SUPABASE_DB_PASSWORD');
  const superuser = backend.replace(
    /^postgresql:\/\/[^@]+@/,
    `postgresql://postgres.${projectRef(backend)}:${encodeURIComponent(password)}@`,
  );
  return { backend, superuser };
}

function projectRef(url: string): string {
  // app_backend.<ref>:...@host
  const m = url.match(/^postgresql:\/\/[^:]+\.([^:]+):/);
  if (!m?.[1]) throw new Error('No se pudo extraer el project ref de DATABASE_URL_APP_BACKEND');
  return m[1];
}

export function newClient(url: string): Client {
  return new Client({ connectionString: url });
}

/** Sufijo único para aislar los fixtures de integración. */
export const runId = `itest${Date.now()}${Math.random().toString(36).slice(2, 8)}`;

/** UUID del superadministrador real; el trigger de roles exige contexto de plataforma. */
export const PLATFORM_ADMIN_ID = process.env.SST_TEST_ADMIN_ID ?? 'f0fe6c4d-c1eb-40cc-b225-d8689139e725';

export interface TenantFixture {
  tenantId: string;
  userId: string;
  siteId: string;
  slug: string;
  email: string;
}

export interface SeedResult {
  tenantA: TenantFixture;
  tenantB: TenantFixture;
}

/**
 * Siembra dos empresas aisladas con usuario, sede, suscripción y rol
 * company_admin. El rol se asigna bajo contexto de plataforma porque el
 * trigger lo exige. Devuelve los IDs necesarios para las pruebas.
 */
export async function seedTwoTenants(
  superuser: Client,
  opts: { contractedUsers?: number; planCode?: string } = {},
): Promise<SeedResult> {
  const contractedUsers = opts.contractedUsers ?? 2;
  const planCode = opts.planCode ?? 'basic';

  // `citext` vive en `extensions` desde la migración 29.
  await superuser.query('SET search_path = public, extensions');

  const tenantA = crypto.randomUUID();
  const tenantB = crypto.randomUUID();
  const userA = crypto.randomUUID();
  const userB = crypto.randomUUID();
  const siteA = crypto.randomUUID();
  const siteB = crypto.randomUUID();

  const slugA = `${runId}-a`;
  const slugB = `${runId}-b`;
  const emailA = `${slugA}@example.com`;
  const emailB = `${slugB}@example.com`;

  await superuser.query(
    `INSERT INTO auth.users (id, email, encrypted_password)
     VALUES ($1, $2, ''), ($3, $4, '')`,
    [userA, emailA, userB, emailB],
  );

  await superuser.query(
    `INSERT INTO core.tenants (id, slug, legal_name, display_name, tax_id, status, risk_level)
     VALUES ($1, $2, 'ITest A S.A.S.', 'ITest A', '900000001', 'active', 'I'),
            ($3, $4, 'ITest B S.A.S.', 'ITest B', '900000002', 'active', 'I')`,
    [tenantA, slugA, tenantB, slugB],
  );

  await superuser.query(
    `INSERT INTO billing.subscriptions (tenant_id, plan_code, contracted_users, status)
     VALUES ($1, $2, $3, 'active'), ($4, $2, $3, 'active')`,
    [tenantA, planCode, contractedUsers, tenantB],
  );

  await superuser.query(
    `INSERT INTO core.sites (id, tenant_id, code, name, is_main)
     VALUES ($1, $2, 'PRINCIPAL', 'Sede A', true),
            ($3, $4, 'PRINCIPAL', 'Sede B', true)`,
    [siteA, tenantA, siteB, tenantB],
  );

  const memberships = await superuser.query(
    `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
     VALUES ($1, $2, $3, 'User A', 'active'),
            ($4, $5, $6, 'User B', 'active')
     RETURNING id, tenant_id`,
    [tenantA, userA, emailA, tenantB, userB, emailB],
  );

  const role = await superuser.query(
    `SELECT id FROM core.roles
      WHERE code = 'company_admin' AND tenant_id IS NULL AND deleted_at IS NULL
      LIMIT 1`,
  );
  const roleId = role.rows[0].id;

  await superuser.query('BEGIN');
  await superuser.query('SELECT app.set_platform_context($1, $2)', [
    PLATFORM_ADMIN_ID,
    'itest-seed',
  ]);
  try {
    for (const m of memberships.rows) {
      await superuser.query(
        `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
         VALUES ($1, $2, $3, NULL)`,
        [m.tenant_id, m.id, roleId],
      );
    }
  } finally {
    await superuser.query('COMMIT');
  }

  return {
    tenantA: { tenantId: tenantA, userId: userA, siteId: siteA, slug: slugA, email: emailA },
    tenantB: { tenantId: tenantB, userId: userB, siteId: siteB, slug: slugB, email: emailB },
  };
}

/** Borra en cascada los fixtures sembrados. */
export async function cleanupTenants(
  superuser: Client,
  ...tenants: TenantFixture[]
): Promise<void> {
  if (tenants.length === 0) return;
  const ids = tenants.map((t) => t.tenantId);
  const userIds = new Set(tenants.map((t) => t.userId));
  try {
    const members = await superuser.query<{ user_id: string }>(
      `SELECT DISTINCT user_id FROM core.memberships
        WHERE tenant_id = ANY($1::uuid[])`,
      [ids],
    );
    const employees = await superuser.query<{ user_id: string }>(
      `SELECT DISTINCT user_id FROM hr.employees
        WHERE tenant_id = ANY($1::uuid[]) AND user_id IS NOT NULL`,
      [ids],
    );
    for (const row of [...members.rows, ...employees.rows]) {
      userIds.add(row.user_id);
    }

    // Primero la empresa: sus cascadas liberan las referencias a auth.users.
    await superuser.query(
      `DELETE FROM core.tenants WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    await superuser.query(
      `DELETE FROM auth.users WHERE id = ANY($1::uuid[])`,
      [[...userIds]],
    );
  } catch {
    // limpieza best-effort
  }
}
