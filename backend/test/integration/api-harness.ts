import { SignJWT } from 'jose';
import type { FastifyInstance, InjectOptions } from 'fastify';
import { Pool, type Client } from 'pg';
import { buildApp } from '../../src/app.js';
import {
  cleanupTenants,
  loadDbUrls,
  newClient,
  PLATFORM_ADMIN_ID,
  seedTwoTenants,
  type TenantFixture,
} from './helpers.js';

const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

export interface TokenOptions {
  userId?: string;
  tenantId?: string;
  employeeId?: string | null;
  permissions?: string[];
  tenantWide?: boolean;
  readOnly?: boolean;
}

export interface ApiCallOptions {
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- los tests consumen respuestas JSON dinámicas
export interface ApiResult<T = any> {
  statusCode: number;
  body: T;
  headers: Record<string, unknown>;
  raw: string;
}

export interface ApiHarness {
  app: FastifyInstance;
  pool: Pool;
  superuser: Client;
  tenantA: TenantFixture;
  tenantB: TenantFixture;
  permissions: string[];
  tokenFor(options?: TokenOptions): Promise<string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ver ApiResult
  call<T = any>(
    method: NonNullable<InjectOptions['method']>,
    url: string,
    options?: ApiCallOptions,
  ): Promise<ApiResult<T>>;
  close(): Promise<void>;
}

/**
 * Levanta Fastify con el pool real de app_backend, siembra dos empresas
 * aisladas y entrega helpers para firmar tokens y ejecutar HTTP in-process.
 */
export async function createApiHarness(
  options: { planCode?: string; contractedUsers?: number } = {},
): Promise<ApiHarness> {
  const urls = loadDbUrls();
  const superuser = newClient(urls.superuser);
  await superuser.connect();

  const seeded = await seedTwoTenants(superuser, {
    contractedUsers: options.contractedUsers ?? 50,
    planCode: options.planCode ?? 'basic',
  });

  const permissionRows = await superuser.query<{ code: string }>(
    'SELECT code FROM core.permissions ORDER BY code',
  );
  const permissions = permissionRows.rows.map((row) => row.code);

  const pool = new Pool({ connectionString: urls.backend, max: 5 });
  const app = await buildApp({ pool });

  async function tokenFor(options: TokenOptions = {}): Promise<string> {
    const tenantId = options.tenantId ?? seeded.tenantA.tenantId;
    const userId = options.userId ?? seeded.tenantA.userId;
    return new SignJWT({
      tenant_id: tenantId,
      roles: ['company_admin'],
      permissions: options.permissions ?? permissions,
      site_ids: [],
      tenant_wide: options.tenantWide ?? true,
      employee_id: options.employeeId ?? null,
      billing_status: 'active',
      read_only: options.readOnly ?? false,
      platform_admin: false,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(jwtSecret);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ver ApiResult
  async function call<T = any>(
    method: NonNullable<InjectOptions['method']>,
    url: string,
    options: ApiCallOptions = {},
  ): Promise<ApiResult<T>> {
    const token = options.token ?? (await tokenFor());
    const response = await app.inject({
      method,
      url,
      headers: {
        authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
      payload: options.body as InjectOptions['payload'],
    });
    let body: T;
    try {
      body = response.json() as T;
    } catch {
      body = response.body as T;
    }
    return {
      statusCode: response.statusCode,
      body,
      headers: response.headers,
      raw: response.body,
    };
  }

  return {
    app,
    pool,
    superuser,
    tenantA: seeded.tenantA,
    tenantB: seeded.tenantB,
    permissions,
    tokenFor,
    call,
    async close() {
      await app.close().catch(() => undefined);
      await pool.end().catch(() => undefined);
      await cleanupTenants(superuser, seeded.tenantA, seeded.tenantB);
      await superuser.end().catch(() => undefined);
    },
  };
}

/** Ejecuta una petición y falla con un mensaje útil si el estado no coincide. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- ver ApiResult
export async function expectStatus<T = any>(
  harness: ApiHarness,
  method: NonNullable<InjectOptions['method']>,
  url: string,
  expected: number,
  options?: ApiCallOptions,
): Promise<ApiResult<T>> {
  const result = await harness.call<T>(method, url, options);
  if (result.statusCode !== expected) {
    throw new Error(
      `${method} ${url} devolvió ${result.statusCode}, esperado ${expected}. Respuesta: ${result.raw}`,
    );
  }
  return result;
}

/** Crea un usuario de Auth, su membresía y lo vincula a un colaborador. */
export async function linkEmployeeAccount(
  harness: ApiHarness,
  employeeId: string,
  siteId: string,
  label: string,
): Promise<string> {
  const userId = crypto.randomUUID();
  const email = `${label}-${crypto.randomUUID()}@example.com`;
  await harness.superuser.query(
    `INSERT INTO auth.users (id, email, encrypted_password)
     VALUES ($1, $2, '')`,
    [userId, email],
  );
  await harness.superuser.query(
    `UPDATE hr.employees SET user_id = $1, email = $2 WHERE id = $3`,
    [userId, email, employeeId],
  );

  const membership = await harness.superuser.query<{ id: string }>(
    `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
     VALUES ($1, $2, $3, $4, 'active')
     RETURNING id`,
    [harness.tenantA.tenantId, userId, email, `Empleado ${label}`],
  );
  const role = await harness.superuser.query<{ id: string }>(
    `SELECT id FROM core.roles
      WHERE code = 'employee' AND tenant_id IS NULL AND deleted_at IS NULL
      LIMIT 1`,
  );
  await harness.superuser.query('BEGIN');
  await harness.superuser.query('SELECT app.set_platform_context($1, $2)', [
    PLATFORM_ADMIN_ID,
    'itest-employee-membership',
  ]);
  try {
    await harness.superuser.query(
      `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
       VALUES ($1, $2, $3, $4)`,
      [
        harness.tenantA.tenantId,
        membership.rows[0]!.id,
        role.rows[0]!.id,
        siteId,
      ],
    );
  } finally {
    await harness.superuser.query('COMMIT');
  }
  return userId;
}
