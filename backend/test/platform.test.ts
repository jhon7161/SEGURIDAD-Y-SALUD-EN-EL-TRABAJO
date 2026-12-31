import { SignJWT, type JWTPayload } from 'jose';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { setAuthUserPassword } from '../src/lib/auth-admin.js';
import {
  createFakePool,
  ok,
  type FakeQueryHandler,
} from './helpers/fake-db.js';

vi.mock('../src/lib/auth-admin.js', () => ({
  upsertAuthUser: vi.fn(async () => ({ userId: USER_ID, created: true })),
  setAuthUserPassword: vi.fn(async () => undefined),
  deleteAuthUser: vi.fn(async () => undefined),
}));

const PLATFORM_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TENANT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ROLE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SUBSCRIPTION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SITE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const MEMBERSHIP_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const USER_ID = '99999999-9999-4999-8999-999999999999';

const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

const tenantRow = {
  id: TENANT_ID,
  slug: 'acme-sas',
  legal_name: 'Acme S.A.S.',
  display_name: 'Acme',
  status: 'onboarding',
  risk_level: 'I',
  worker_count: 0,
  created_at: new Date('2026-10-24T12:00:00.000Z'),
};

const subscriptionRow = {
  id: SUBSCRIPTION_ID,
  plan_code: 'basic',
  status: 'trialing',
  contracted_users: 5,
  billing_cycle: 'monthly',
  current_period_end: new Date('2026-11-23T12:00:00.000Z'),
  trial_ends_at: new Date('2026-11-23T12:00:00.000Z'),
};

const siteRow = {
  id: SITE_ID,
  code: 'MAIN',
  name: 'Sede principal',
  is_main: true,
  status: 'active',
};

const tenantListRow = {
  ...tenantRow,
  plan_code: 'basic',
  billing_status: 'trialing',
  contracted_users: 5,
  site_count: 1,
  pesv_enabled: false,
};

const tenantDetailRow = {
  ...tenantRow,
  tax_id: '900123456-7',
  tax_id_type: 'NIT',
  email: 'contacto@acme.test',
  phone: null,
  address: null,
  city: null,
  department: null,
  country_code: 'CO',
  timezone: 'America/Bogota',
  currency: 'COP',
  updated_at: new Date('2026-10-24T12:00:00.000Z'),
  subscription_id: SUBSCRIPTION_ID,
  plan_code: 'basic',
  billing_status: 'trialing',
  contracted_users: 5,
  billing_cycle: 'monthly',
  current_period_end: new Date('2026-11-23T12:00:00.000Z'),
  trial_ends_at: new Date('2026-11-23T12:00:00.000Z'),
  sites: [
    {
      id: SITE_ID,
      code: 'MAIN',
      name: 'Sede principal',
      risk_level: null,
      is_main: true,
      status: 'active',
    },
  ],
};

const licenseUsageRow = {
  contracted_users: 5,
  active_employees: 1,
  usage_pct: '20.00',
  warning: false,
  over_limit: false,
  status: 'trialing',
};

const updatedTenantRow = {
  ...tenantRow,
  display_name: 'Acme Nuevo',
  updated_at: new Date('2026-10-24T13:00:00.000Z'),
};

const updatedSubscriptionRow = {
  id: SUBSCRIPTION_ID,
  tenant_id: TENANT_ID,
  plan_code: 'basic',
  status: 'blocked',
  contracted_users: 5,
  billing_cycle: 'monthly',
  current_period_end: new Date('2026-11-23T12:00:00.000Z'),
  trial_ends_at: new Date('2026-11-23T12:00:00.000Z'),
  blocked_at: new Date('2026-10-24T13:00:00.000Z'),
  blocked_by: PLATFORM_ID,
};

let duplicateTenant = false;
let activeEmployees = 1;

const fakeHandler: FakeQueryHandler = (sql, params) => {
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
    return ok();
  }

  if (sql.includes('set_platform_context')) {
    return ok();
  }

  if (sql.includes('set_user_context')) {
    return ok();
  }

  if (sql.includes('app.is_platform_admin()')) {
    return ok([{ allowed: true }]);
  }

  if (sql.includes('app.provision_user_membership')) {
    return ok([{ membership_id: MEMBERSHIP_ID }]);
  }

  if (sql.includes("app.platform_tenant_accounts($1, 'company_admin')") &&
      sql.includes('lower(email) = lower($2)')) {
    return ok(params?.[0] === TENANT_ID && params[1] === 'admin@acme.test'
      ? [{ user_id: USER_ID, full_name: 'Admin Acme', status: 'active' }]
      : []);
  }

  if (sql.includes('app.plan_allowed_risk_levels')) {
    return ok([{ allowed_risk_levels: ['I', 'II', 'III'] }]);
  }

  if (sql.includes('FROM core.roles')) {
    return ok([{ id: ROLE_ID }]);
  }

  if (sql.includes('INSERT INTO core.tenants')) {
    if (duplicateTenant) {
      throw Object.assign(
        new Error(
          'duplicate key value violates unique constraint "tenants_slug_key"',
        ),
        { code: '23505', constraint: 'tenants_slug_key' },
      );
    }
    return ok([tenantRow]);
  }

  if (sql.includes('INSERT INTO billing.subscriptions')) {
    return ok([subscriptionRow]);
  }

  if (sql.includes('INSERT INTO core.sites')) {
    return ok([siteRow]);
  }

  if (sql.includes('UPDATE core.tenants')) {
    return ok([updatedTenantRow]);
  }

  if (sql.includes('FROM billing.subscriptions')) {
    return ok([subscriptionRow]);
  }

  if (sql.includes('UPDATE billing.subscriptions')) {
    return ok([updatedSubscriptionRow]);
  }

  if (sql.includes('AS total')) {
    return ok([{ total: 1 }]);
  }

  if (sql.includes('site_count')) {
    return ok([tenantListRow]);
  }

  if (sql.includes('subscription_id')) {
    return ok([tenantDetailRow]);
  }

  if (sql.includes('FROM billing.plan_prices')) {
    return ok([
      {
        id: '11111111-1111-4111-8111-111111111111',
        plan_code: 'basic',
        min_users: 1,
        max_users: 10,
        monthly_price_cop: '100000.00',
        annual_price_cop: '1000000.00',
        is_active: true,
      },
    ]);
  }

  if (sql.includes('FROM billing.plan_eligibility')) {
    return ok([
      {
        id: '22222222-2222-4222-8222-222222222222',
        plan_code: 'basic',
        min_workers: 1,
        max_workers: 10,
        risk_levels: ['I', 'II', 'III'],
        standards_count: 7,
        is_active: true,
      },
    ]);
  }

  if (sql.includes('FROM billing.plans')) {
    return ok([
      {
        code: 'basic',
        name: 'Básico',
        description: 'Plan básico',
        standards_count: 7,
        is_active: true,
      },
    ]);
  }

  if (sql.includes('FROM app.license_usage')) {
    return ok([{ ...licenseUsageRow, active_employees: activeEmployees }]);
  }

  if (sql.includes('SELECT 1 FROM core.tenants')) {
    return ok([{ '?column?': 1 }]);
  }

  if (sql.includes('INSERT INTO core.tenant_features')) {
    if (sql.includes('RETURNING feature_code')) {
      const enabled = Boolean(params?.[2]);
      return ok([
        {
          feature_code: String(params?.[1] ?? 'pesv'),
          enabled,
          enabled_at: enabled ? new Date('2026-12-23T12:00:00.000Z') : null,
        },
      ]);
    }
    return ok();
  }

  if (sql.includes('FROM core.tenant_features')) {
    return ok([]);
  }

  throw new Error(`SQL inesperado en la prueba: ${sql}`);
};

const fake = createFakePool(fakeHandler);

let app: FastifyInstance;

async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(payload.sub))
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(jwtSecret);
}

const validBody = {
  slug: 'acme-sas',
  legal_name: 'Acme S.A.S.',
  display_name: 'Acme',
  tax_id: '900123456-7',
  risk_level: 'I',
  plan_code: 'basic',
  contracted_users: 5,
  site: {
    code: 'MAIN',
    name: 'Sede principal',
  },
  admin: {
    email: 'admin@acme.test',
    full_name: 'Admin Acme',
    password: 'ClaveSegura123',
  },
};

beforeAll(async () => {
  app = await buildApp({ pool: fake.pool });
});

afterAll(async () => {
  await app.close();
});

describe('platform tenants', () => {
  it('restablece el acceso solo para un administrador de la empresa elegida', async () => {
    const token = await signToken({ sub: PLATFORM_ID, platform_admin: true });
    const reset = (tenantId: string) => app.inject({
      method: 'POST',
      url: `/v1/platform/tenants/${tenantId}/admins/password`,
      headers: { authorization: `Bearer ${token}` },
      payload: { email: validBody.admin.email, password: validBody.admin.password },
    });
    vi.mocked(setAuthUserPassword).mockClear();
    expect((await reset(SITE_ID)).statusCode).toBe(404);
    expect(setAuthUserPassword).not.toHaveBeenCalled();
    const response = await reset(TENANT_ID);
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(setAuthUserPassword).toHaveBeenCalledExactlyOnceWith(USER_ID, validBody.admin.password);
  });

  it('crea empresa, suscripción, sede y administrador con contraseña', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/platform/tenants',
      headers: { authorization: `Bearer ${token}` },
      payload: validBody,
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body).toMatchObject({
      tenant: { id: TENANT_ID, slug: 'acme-sas' },
      subscription: { plan_code: 'basic', status: 'trialing' },
      site: { id: SITE_ID, is_main: true },
      admin: {
        user_id: USER_ID,
        membership_id: MEMBERSHIP_ID,
        email: 'admin@acme.test',
        created: true,
      },
      public_url: 'https://acme-sas.vamostio.com/empresa/acme-sas',
      login_url: 'https://acme-sas.vamostio.com/empresa/acme-sas/login',
      local_public_path: '/empresa/acme-sas',
      local_login_path: '/empresa/acme-sas/login',
    });
    expect(body).not.toHaveProperty('invitation');
    expect(body).not.toHaveProperty('invitation_url');
    expect(JSON.stringify(body)).not.toContain('ClaveSegura123');
    expect(
      fake.queries.some((query) =>
        query.sql.includes('set_platform_context'),
      ),
    ).toBe(true);
  });

  it('rechaza un slug inválido antes de tocar la base de datos', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });
    const before = fake.queries.length;

    const response = await app.inject({
      method: 'POST',
      url: '/v1/platform/tenants',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...validBody, slug: 'Acme' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: { code: 'bad_request' },
    });
    expect(
      fake.queries
        .slice(before)
        .some((query) => query.sql.includes('INSERT INTO core.tenants')),
    ).toBe(false);
  });

  it('convierte el slug duplicado en un conflicto legible', async () => {
    duplicateTenant = true;
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/platform/tenants',
      headers: { authorization: `Bearer ${token}` },
      payload: validBody,
    });

    duplicateTenant = false;

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: {
        code: 'conflict',
        message: 'Ya existe una empresa con ese slug',
      },
    });
  });

  it('exige platform_admin y no acepta un token de empresa', async () => {
    const token = await signToken({
      sub: USER_ID,
      tenant_id: TENANT_ID,
      platform_admin: false,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/platform/tenants',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: { code: 'forbidden' },
    });
  });

  it('lista empresas con paginación y conteo de sedes', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/platform/tenants?page=1&page_size=10',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      items: [
        {
          id: TENANT_ID,
          slug: 'acme-sas',
          plan_code: 'basic',
          billing_status: 'trialing',
          site_count: 1,
          pesv_enabled: false,
        },
      ],
      total: 1,
      page: 1,
      page_size: 10,
    });
  });

  it('expone y actualiza el feature PESV por empresa', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const listResponse = await app.inject({
      method: 'GET',
      url: `/v1/platform/tenants/${TENANT_ID}/features`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toMatchObject({
      items: [{ feature_code: 'pesv', enabled: false, enabled_at: null }],
    });

    const updateResponse = await app.inject({
      method: 'PUT',
      url: `/v1/platform/tenants/${TENANT_ID}/features/pesv`,
      headers: { authorization: `Bearer ${token}` },
      payload: { enabled: true },
    });
    expect(updateResponse.statusCode).toBe(200);
    expect(updateResponse.json()).toMatchObject({
      feature_code: 'pesv',
      enabled: true,
    });

    const badResponse = await app.inject({
      method: 'PUT',
      url: `/v1/platform/tenants/${TENANT_ID}/features/otro`,
      headers: { authorization: `Bearer ${token}` },
      payload: { enabled: true },
    });
    expect(badResponse.statusCode).toBe(400);
  });

  it('devuelve el detalle de una empresa con sedes y uso de licencias', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: `/v1/platform/tenants/${TENANT_ID}`,
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: TENANT_ID,
      sites: [{ id: SITE_ID, is_main: true }],
      license_usage: { active_employees: 1, warning: false },
    });
  });

  it('devuelve el uso de licencias por separado', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: `/v1/platform/tenants/${TENANT_ID}/license-usage`,
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      contracted_users: 5,
      active_employees: 1,
      over_limit: false,
    });
  });

  it('lista planes, precios y elegibilidad', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/platform/plans',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      plans: [{ code: 'basic', standards_count: 7 }],
      prices: [{ plan_code: 'basic', min_users: 1 }],
      eligibility: [{ plan_code: 'basic', standards_count: 7 }],
    });
  });

  it('actualiza los datos editables de una empresa', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/platform/tenants/${TENANT_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { display_name: 'Acme Nuevo' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: TENANT_ID,
      display_name: 'Acme Nuevo',
    });
  });

  it('rechaza una actualización de empresa sin campos', async () => {
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });
    const before = fake.queries.length;

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/platform/tenants/${TENANT_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    expect(
      fake.queries
        .slice(before)
        .some((query) => query.sql.includes('INSERT INTO core.tenants')),
    ).toBe(false);
  });

  it('bloquea manualmente una suscripción', async () => {
    activeEmployees = 1;
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/platform/tenants/${TENANT_ID}/subscription`,
      headers: { authorization: `Bearer ${token}` },
      payload: { status: 'blocked' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      subscription: {
        tenant_id: TENANT_ID,
        status: 'blocked',
      },
      license_usage: { active_employees: 1 },
    });
  });

  it('no permite reducir licencias por debajo de los colaboradores activos', async () => {
    activeEmployees = 3;
    const token = await signToken({
      sub: PLATFORM_ID,
      platform_admin: true,
    });
    const before = fake.queries.length;

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/platform/tenants/${TENANT_ID}/subscription`,
      headers: { authorization: `Bearer ${token}` },
      payload: { contracted_users: 2 },
    });

    activeEmployees = 1;

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: { code: 'license_limit_reached' },
    });
    expect(
      fake.queries
        .slice(before)
        .some((query) => query.sql.includes('UPDATE billing.subscriptions')),
    ).toBe(false);
  });
});
