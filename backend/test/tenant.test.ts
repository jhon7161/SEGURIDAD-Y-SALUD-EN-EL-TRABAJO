import { SignJWT, type JWTPayload } from 'jose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import {
  createFakePool,
  ok,
  type FakeQueryHandler,
} from './helpers/fake-db.js';

const TENANT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_ID = '99999999-9999-4999-8999-999999999999';
const SITE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SITE_2_ID = '12121212-1212-4212-8212-121212121212';

const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

const settingsRow = {
  id: TENANT_ID,
  slug: 'acme-sas',
  legal_name: 'Acme S.A.S.',
  display_name: 'Acme',
  tax_id: '900123456-7',
  tax_id_type: 'NIT',
  email: 'contacto@acme.test',
  phone: '+57 300 000 0000',
  address: 'Calle 1 # 2-3',
  city: 'Bogotá',
  department: 'Cundinamarca',
  country_code: 'CO',
  status: 'onboarding',
  risk_level: 'II',
  worker_count: 15,
  timezone: 'America/Bogota',
  currency: 'COP',
  logo_url: null,
  primary_color: '#2dd4bf',
  created_at: new Date('2026-10-24T12:00:00.000Z'),
  updated_at: new Date('2026-10-24T12:00:00.000Z'),
  branding: { logo_url: null, primary_color: '#2dd4bf' },
  contact: {
    email: 'contacto@acme.test',
    phone: '+57 300 000 0000',
    address: 'Calle 1 # 2-3',
    city: 'Bogotá',
    department: 'Cundinamarca',
  },
  social: {},
  security: {},
  notifications: {},
  login_message: 'Bienvenido a Acme',
  settings_created_at: new Date('2026-10-24T12:00:00.000Z'),
  settings_updated_at: new Date('2026-10-24T12:00:00.000Z'),
};

const siteRow = {
  id: SITE_ID,
  code: 'PRINCIPAL',
  name: 'Sede principal',
  address: 'Calle 1 # 2-3',
  city: 'Bogotá',
  department: 'Cundinamarca',
  risk_level: null,
  is_main: true,
  status: 'active',
  created_at: new Date('2026-10-24T12:00:00.000Z'),
  updated_at: new Date('2026-10-24T12:00:00.000Z'),
};

const secondSiteRow = {
  ...siteRow,
  id: SITE_2_ID,
  code: 'NORTE',
  name: 'Sede Norte',
  is_main: false,
};

const siteLimitsRow = {
  plan_code: 'basic',
  plan_name: 'Básico',
  contracted_users: 5,
  site_count: 2,
  allowed_risk_levels: ['I', 'II', 'III'],
};

let siteLimits = { ...siteLimitsRow };

let currentSettings = { ...settingsRow };
let currentSite = { ...siteRow };
let writeAllowed = true;
let duplicateSiteCode = false;
let settingsUpdated = false;

const fakeHandler: FakeQueryHandler = (sql, params) => {
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
    return ok();
  }

  if (sql.includes('set_tenant_context')) {
    return ok();
  }

  if (sql.includes('app.has_permission(')) {
    return ok([{ allowed: tenantPermissionAllowed }]);
  }

  if (sql.includes('app.has_tenant_wide_access()')) {
    return ok([{ wide: true }]);
  }

  if (sql.includes('app.is_site_accessible(')) {
    return ok([{ allowed: true }]);
  }

  if (sql.includes('tenant_write_allowed')) {
    return ok([{ allowed: writeAllowed }]);
  }

  if (sql.includes('JOIN core.tenant_settings')) {
    return ok([currentSettings]);
  }

  if (sql.includes('UPDATE core.tenants')) {
    currentSettings = {
      ...currentSettings,
      display_name: String(params?.[0] ?? currentSettings.display_name),
    };
    return ok([{ id: TENANT_ID }]);
  }

  if (sql.includes('UPDATE core.tenant_settings')) {
    settingsUpdated = true;
    return ok([{ tenant_id: TENANT_ID }]);
  }

  if (sql.includes('FROM app.site_plan_limits')) {
    return ok([siteLimits]);
  }

  if (sql.includes('SELECT id, is_main')) {
    return ok([{ id: currentSite.id, is_main: currentSite.is_main }]);
  }

  if (sql.includes('FROM core.sites') && sql.includes('ORDER BY is_main')) {
    return ok([siteRow, secondSiteRow]);
  }

  if (sql.includes('INSERT INTO core.sites')) {
    if (duplicateSiteCode) {
      throw Object.assign(
        new Error(
          'duplicate key value violates unique constraint "uq_sites_tenant_code"',
        ),
        { code: '23505', constraint: 'uq_sites_tenant_code' },
      );
    }
    return ok([
      {
        ...siteRow,
        id: SITE_2_ID,
        code: String(params?.[1]),
        name: String(params?.[2]),
        is_main: false,
      },
    ]);
  }

  if (sql.includes('SET is_main = false')) {
    return ok();
  }

  if (sql.includes('UPDATE core.sites')) {
    const name = params?.[0];
    const isMain = params?.find((value) => typeof value === 'boolean');
    const siteId = params?.[params.length - 2];
    currentSite = {
      ...currentSite,
      ...(typeof siteId === 'string' ? { id: siteId } : {}),
      ...(typeof name === 'string' ? { name } : {}),
      ...(typeof isMain === 'boolean' ? { is_main: isMain } : {}),
    };
    return ok([currentSite]);
  }

  throw new Error(`SQL inesperado en la prueba: ${sql}`);
};

const fake = createFakePool(fakeHandler);

let tenantPermissionAllowed = true;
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

const fullPermissions = [
  'settings.read',
  'settings.update',
  'tenant.update',
  'site.read',
  'site.create',
  'site.update',
];

async function tenantToken(
  permissions: string[] = fullPermissions,
  tenantWide = true,
): Promise<string> {
  return signToken({
    sub: USER_ID,
    tenant_id: TENANT_ID,
    permissions,
    tenant_wide: tenantWide,
  });
}

beforeAll(async () => {
  app = await buildApp({ pool: fake.pool });
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  currentSettings = { ...settingsRow };
  currentSite = { ...siteRow };
  siteLimits = { ...siteLimitsRow };
  writeAllowed = true;
  duplicateSiteCode = false;
  settingsUpdated = false;
});

describe('tenant settings', () => {
  it('devuelve la empresa, la configuración y las URLs de acceso', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      company: {
        id: TENANT_ID,
        slug: 'acme-sas',
        display_name: 'Acme',
        risk_level: 'II',
      },
      settings: {
        branding: { primary_color: '#2dd4bf' },
        login_message: 'Bienvenido a Acme',
      },
      access: {
        public_url: 'https://acme-sas.vamostio.com/empresa/acme-sas',
        login_url: 'https://acme-sas.vamostio.com/empresa/acme-sas/login',
        local_login_path: '/empresa/acme-sas/login',
        reserved_domain: 'acme-sas.vamostio.com',
      },
    });
    expect(
      fake.queries.some((query) => query.sql.includes('set_tenant_context')),
    ).toBe(true);
  });

  it('exige el permiso settings.read', async () => {
    tenantPermissionAllowed = false;
    const token = await tenantToken(['site.read']);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: { code: 'forbidden' },
    });
    tenantPermissionAllowed = true;
  });

  it('rechaza un token de plataforma sin tenant', async () => {
    const token = await signToken({
      sub: USER_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(403);
  });

  it('actualiza datos de la empresa y la configuración', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'PATCH',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        display_name: 'Acme Renovada',
        login_message: 'Nuevo mensaje',
        contact: { phone: '+57 311 111 1111' },
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().company.display_name).toBe('Acme Renovada');
    expect(settingsUpdated).toBe(true);
    expect(
      fake.queries.some(
        (query) =>
          query.sql.includes('UPDATE core.tenants') &&
          query.sql.includes('display_name = $1'),
      ),
    ).toBe(true);
    expect(
      fake.queries.some(
        (query) =>
          query.sql.includes('UPDATE core.tenant_settings') &&
          query.sql.includes('contact = COALESCE'),
      ),
    ).toBe(true);
  });

  it('no permite cambiar datos de la empresa sin tenant.update', async () => {
    const token = await tenantToken(['settings.read', 'settings.update']);

    const response = await app.inject({
      method: 'PATCH',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
      payload: { display_name: 'Acme Renovada' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: { code: 'forbidden' },
    });
  });

  it('bloquea la escritura cuando la empresa está en solo lectura', async () => {
    writeAllowed = false;
    const token = await tenantToken();

    const response = await app.inject({
      method: 'PATCH',
      url: '/v1/tenant/settings',
      headers: { authorization: `Bearer ${token}` },
      payload: { login_message: 'Nuevo mensaje' },
    });

    expect(response.statusCode).toBe(423);
    expect(response.json()).toMatchObject({
      error: { code: 'tenant_read_only' },
    });
    expect(settingsUpdated).toBe(false);
  });
});

describe('tenant sites', () => {
  it('lista las sedes accesibles', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      items: [
        { id: SITE_ID, code: 'PRINCIPAL', is_main: true },
        { id: SITE_2_ID, code: 'NORTE', is_main: false },
      ],
      total: 2,
      limits: {
        plan_code: 'basic',
        max_sites: 5,
        allowed_risk_levels: ['I', 'II', 'III'],
      },
    });
  });

  it('crea una sede y normaliza el código a mayúsculas', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        code: 'norte',
        name: 'Sede Norte',
        city: 'Medellín',
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      id: SITE_2_ID,
      code: 'NORTE',
      name: 'Sede Norte',
      is_main: false,
    });
  });

  it('convierte el código duplicado en un conflicto legible', async () => {
    duplicateSiteCode = true;
    const token = await tenantToken();

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'norte', name: 'Sede Norte' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: {
        code: 'conflict',
        message: 'Ya existe una sede con ese código en la empresa',
      },
    });
  });

  it('rechaza un riesgo de sede superior al plan', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'RIESGO', name: 'Sede Riesgo', risk_level: 'IV' },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: {
        code: 'site_risk_not_allowed',
        message: expect.stringContaining('mejora tu plan y ponte en contacto'),
      },
    });
  });

  it('rechaza crear sedes por encima de las licencias contratadas', async () => {
    siteLimits = { ...siteLimitsRow, site_count: 5, contracted_users: 5 };
    const token = await tenantToken();

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'EXTRA', name: 'Sede Extra' },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: { code: 'site_limit_reached' },
    });
  });

  it('rechaza actualizar una sede con un riesgo no permitido', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/tenant/sites/${SITE_2_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { risk_level: 'V' },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: { code: 'site_risk_not_allowed' },
    });
  });

  it('rechaza un código inválido antes de tocar la base de datos', async () => {
    const token = await tenantToken();
    const before = fake.queries.length;

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'sede norte', name: 'Sede Norte' },
    });

    expect(response.statusCode).toBe(400);
    expect(
      fake.queries
        .slice(before)
        .some((query) => query.sql.includes('INSERT INTO core.sites')),
    ).toBe(false);
  });

  it('actualiza una sede y permite marcarla como principal si es tenant-wide', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/tenant/sites/${SITE_2_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Sede Norte Renovada', is_main: true },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: SITE_2_ID,
      name: 'Sede Norte Renovada',
      is_main: true,
    });
    expect(
      fake.queries.some((query) => query.sql.includes('SET is_main = false')),
    ).toBe(true);
  });

  it('no permite cambiar la sede principal a un usuario de sede', async () => {
    const token = await tenantToken(fullPermissions, false);

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/tenant/sites/${SITE_2_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { is_main: true },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: { code: 'forbidden' },
    });
  });

  it('no permite dejar la empresa sin sede principal', async () => {
    const token = await tenantToken();

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/tenant/sites/${SITE_ID}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { is_main: false },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: { code: 'unprocessable_entity' },
    });
  });

  it('bloquea la creación de sedes en solo lectura', async () => {
    writeAllowed = false;
    const token = await tenantToken();

    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sites',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'NORTE', name: 'Sede Norte' },
    });

    expect(response.statusCode).toBe(423);
    expect(response.json()).toMatchObject({
      error: { code: 'tenant_read_only' },
    });
  });
});
