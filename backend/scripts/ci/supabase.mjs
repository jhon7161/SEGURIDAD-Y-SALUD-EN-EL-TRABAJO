import process from 'node:process';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { checkTestTarget } from '../../../.github/scripts/check-sst-target.mjs';

const mode = process.argv[2];
const env = process.env;
const backend = fileURLToPath(new URL('../../', import.meta.url));
const migrations = join(backend, '../supabase/migrations');
if (
  !['integration', 'e2e'].includes(mode) ||
  env.GITHUB_ACTIONS !== 'true' ||
  env.RUNNER_ENVIRONMENT !== 'github-hosted' ||
  !env.RUNNER_TEMP ||
  !env.GITHUB_ENV ||
  ['.env', '.env.local'].some((file) => existsSync(join(backend, file)))
) {
  throw new Error('Se requiere un runner desechable de GitHub sin configuración local.');
}

const dir = mkdtempSync(join(env.RUNNER_TEMP, 'optimus-'));
const project = 'sst-' + randomBytes(6).toString('hex');
mkdirSync(join(dir, 'supabase'));
writeFileSync(
  join(dir, 'supabase/config.toml'),
  `project_id = "${project}"
[api]
port = 54321
[db]
port = 54322
major_version = 17
[db.seed]
enabled = false
[auth]
site_url = "http://localhost:5173"
[auth.rate_limit]
sign_in_sign_ups = 500
token_refresh = 500
[auth.hook.custom_access_token]
enabled = true
uri = "pg-functions://postgres/public/custom_access_token_hook"
`,
);
function cli(...args) {
  const result = spawnSync('supabase', args, {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  // La salida de start y status contiene credenciales incluso en un proyecto local.
  if (result.status !== 0) {
    const detail = (result.stderr || '')
      .split('\n')
      .filter((line) => !/secret|key|password|token|jwt|postgresql:|eyJ/i.test(line))
      .slice(-14)
      .join('\n');
    throw new Error('Fallo de supabase ' + args[0] + ': ' + detail);
  }
  return result.stdout;
}

const opaque = () => randomBytes(24).toString('hex');
const adminId = randomUUID();
const cfg = { SST_CI_LOCAL: '1', SST_TEST_ADMIN_ID: adminId };
function mask(value) {
  if (!value || /[\r\n]/.test(value)) throw new Error('Valor temporal no válido');
  console.log('::add-mask::' + value);
}

async function migrate(db) {
  await db.connect();
  const fresh = await db.query(
    "SELECT to_regnamespace('core') IS NULL AND to_regnamespace('sst') IS NULL AND NOT EXISTS(SELECT 1 FROM auth.users) AS ok",
  );
  if (!fresh.rows[0].ok) throw new Error('Se esperaba una instancia nueva y vacía.');
  await db.query(`CREATE SCHEMA IF NOT EXISTS supabase_migrations;
    CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations(version text PRIMARY KEY, name text, statements text[]);
    SET search_path = public, extensions`);
  const files = readdirSync(migrations)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    try {
      if (file === '20261027000400_recruitment_permissions.sql') {
        // Identidad sin contraseña para las asignaciones de roles del sistema.
        await db.query("INSERT INTO auth.users(id,email) VALUES ($1,'platform@ci.invalid')", [
          adminId,
        ]);
        await db.query(
          "INSERT INTO core.platform_admins(user_id,email,full_name) VALUES ($1,'platform@ci.invalid','CI SST')",
          [adminId],
        );
      }
      // En PG17 el creador del rol no recibe automáticamente SET ROLE.
      // Solo lo necesita la limpieza histórica, en la base efímera del runner.
      const cleanup = file === '20261024001900_cleanup_test_helpers.sql';
      if (cleanup) await db.query('GRANT app_backend TO postgres WITH SET TRUE, INHERIT FALSE');
      await db.query(readFileSync(join(migrations, file), 'utf8'));
      if (cleanup) await db.query('GRANT app_backend TO postgres WITH SET FALSE, INHERIT FALSE');
    } catch (error) {
      throw new Error(file + ' (' + error.code + ') ' + error.message, { cause: error });
    }
  }
  console.log(files.length + ' migraciones aplicadas en Supabase temporal');
}

async function addMember(db, auth, email, password, role) {
  const { data, error } = await auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error('No se pudo crear la cuenta temporal de ' + role + ': ' + error.message, { cause: error });
  await db.query('BEGIN');
  await db.query('SELECT app.set_platform_context($1,$2)', [adminId, 'ci']);
  const member = await db.query(
    `INSERT INTO core.memberships(tenant_id,user_id,email,full_name,status)
    SELECT id,$1,$2,'SST Demo','active' FROM core.tenants WHERE slug='demo-integral'
    RETURNING id,tenant_id`,
    [data.user.id, email],
  );
  const { id, tenant_id } = member.rows[0];
  const assigned = await db.query(
    `INSERT INTO core.membership_roles(tenant_id,membership_id,role_id)
    SELECT $1,$2,id FROM core.roles WHERE code=$3 AND tenant_id IS NULL AND deleted_at IS NULL`,
    [tenant_id, id, role],
  );
  if (assigned.rowCount !== 1) throw new Error('Falta el rol ' + role);
  await db.query('COMMIT');
}

async function prepare() {
  cli(
    'start',
    '-x',
    'studio,realtime,edge-runtime,logflare,vector,imgproxy,postgres-meta,supavisor,inbucket',
  );
  const local = JSON.parse(cli('status', '-o', 'json'));
  const dbUrl = new URL(local.DB_URL);
  if (
    local.API_URL !== 'http://127.0.0.1:54321' ||
    dbUrl.protocol !== 'postgresql:' ||
    dbUrl.host !== '127.0.0.1:54322' ||
    dbUrl.pathname !== '/postgres' ||
    dbUrl.search ||
    dbUrl.hash ||
    dbUrl.username !== 'postgres' ||
    !dbUrl.password
  )
    throw new Error('Destino local inesperado');
  const backendPassword = opaque();
  const appUrl = new URL(dbUrl);
  appUrl.username = 'app_backend';
  appUrl.password = backendPassword;
  Object.assign(cfg, {
    SUPABASE_URL: local.API_URL,
    SUPABASE_ANON_KEY: local.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
    SUPABASE_DB_PASSWORD: decodeURIComponent(dbUrl.password),
    DATABASE_URL_APP_BACKEND: appUrl.href,
  });
  [backendPassword, local.SERVICE_ROLE_KEY, appUrl.href].forEach(mask);
  if (mode === 'e2e') {
    Object.assign(cfg, {
      E2E_EMAIL: 'admin@demo-integral.com',
      E2E_PASSWORD: 'Ci!A7' + opaque(),
      E2E_AUDITOR_PASSWORD: 'Ci!B9' + opaque(),
      E2E_TENANT_SLUG: 'demo-integral',
      E2E_COMPANY_NAME: 'Clínica Demo Integral',
      VITE_SUPABASE_URL: local.API_URL,
      VITE_SUPABASE_ANON_KEY: local.ANON_KEY,
    });
    // El usuario empleado de la demo efímera se crea con la misma clave de CI.
    cfg.E2E_EMPLOYEE_PASSWORD = cfg.E2E_PASSWORD;
    mask(cfg.E2E_PASSWORD);
    mask(cfg.E2E_AUDITOR_PASSWORD);
  }
  checkTestTarget({ ...env, ...cfg }, mode);
  const db = new Client({ connectionString: dbUrl.href });
  try {
    await migrate(db);
    await db.query("ALTER ROLE app_backend PASSWORD '" + backendPassword + "'");
    const { auth } = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    if (mode === 'integration') {
      await db.query(`INSERT INTO core.tenants(slug,legal_name,display_name,tax_id,status,risk_level)
        VALUES ('demo-integral','Demo CI','Clínica Demo Integral','901987654-3','active','V');
        INSERT INTO billing.subscriptions(tenant_id,plan_code,contracted_users,status)
        SELECT id,'premium',100,'active' FROM core.tenants WHERE slug='demo-integral'`);
      await addMember(db, auth, 'sst@demo-integral.com', 'Ci!C2' + opaque(), 'sst_manager');
    } else {
      execFileSync(
        process.execPath,
        ['--import','tsx', 'scripts/seed-demo-company.ts'],
        {
          cwd: backend,
          stdio: 'inherit',
          env: { ...env, ...cfg, SKIP_DEMO_INDICATORS: '1' },
        },
      );
      // Las migraciones se aplican antes de crear la empresa. Recuperar solo
      // el bloque de datos de PESV, sin repetir DDL ni activar otras empresas.
      const pesv = readFileSync(join(migrations, '20261222000600_pesv_module.sql'), 'utf8');
      const fixture = pesv.split('-- 3. Datos demo para visualizar el módulo')[1]?.match(/DO \$\$[\s\S]+?END \$\$;/)?.[0];
      if (!fixture) throw new Error('No se encontró la semilla del PESV');
      await db.query(`INSERT INTO core.tenant_features (tenant_id, feature_code, enabled, enabled_at)
        SELECT id, 'pesv', true, now() FROM core.tenants WHERE slug='demo-integral'
        ON CONFLICT (tenant_id,feature_code) DO UPDATE SET enabled=true, enabled_at=now()`);
      await db.query(fixture);
      // La empresa se crea después de las migraciones. Cargar solo los datos del equipo demo.
      const equipment = readFileSync(join(migrations, '20261114000300_sst_equipment_demo_seed.sql'), 'utf8');
      const equipmentFixture = equipment.match(/DO \$\$[\s\S]+?END \$\$;/)?.[0];
      if (!equipmentFixture) throw new Error('No se encontró la semilla de equipos');
      await db.query(equipmentFixture);
      await db.query(readFileSync(join(backend, 'scripts/ci/calendar.sql'), 'utf8'));
      // Usar el UUID de esta instancia desechable en todas las pruebas de salud.
      const worker = await db.query(`
        SELECT e.id, e.tenant_id, e.first_name || ' ' || e.last_name AS name
          FROM hr.employees e JOIN core.tenants t ON t.id = e.tenant_id
         WHERE t.slug = 'demo-integral' AND e.document_number = '10101010'
           AND e.deleted_at IS NULL`);
      if (worker.rowCount !== 1) throw new Error('Falta el trabajador de prueba de salud ocupacional');
      const { id, tenant_id, name } = worker.rows[0];
      cfg.E2E_HEALTH_EMPLOYEE_ID = id;
      await db.query(`
        INSERT INTO sst.management_records
          (tenant_id, record_type, standard_codes, title, responsible_employee_id,
           start_date, due_date, status, progress, metadata)
        VALUES ($1, 'otro', ARRAY['3.1.4','3.1.6'], 'Seguimiento SVE visual', $2,
          (now() AT TIME ZONE 'America/Bogota')::date,
          (now() AT TIME ZONE 'America/Bogota')::date + 90, 'in_progress', 25,
          jsonb_build_object('sve', true, 'sve_program','visual', 'employee_id', $2::uuid,
                             'employee_name', $3::text))
        ON CONFLICT DO NOTHING`, [tenant_id, id, name]);
      await addMember(
        db,
        auth,
        'auditor.ministerio@demo-integral.com',
        cfg.E2E_AUDITOR_PASSWORD,
        'auditor',
      );
    }
  } finally {
    await db.end();
  }
  for (const [key, value] of Object.entries(cfg)) {
    if (!value || /[\r\n]/.test(value)) throw new Error('Variable inválida ' + key);
    appendFileSync(env.GITHUB_ENV, key + '=' + value + '\n');
  }
}
await prepare();
