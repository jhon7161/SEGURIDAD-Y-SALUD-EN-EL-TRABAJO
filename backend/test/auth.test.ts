import { SignJWT, type JWTPayload } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';
const MEMBERSHIP_ID = '33333333-3333-4333-8333-333333333333';
const SITE_ID = '44444444-4444-4444-8444-444444444444';

const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
});

async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(payload.sub))
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(jwtSecret);
}

describe('auth', () => {
  it('rechaza un request sin Bearer', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      error: { code: 'unauthorized' },
    });
  });

  it('rechaza un token inválido', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
      headers: { authorization: 'Bearer token-invalido' },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      error: { code: 'unauthorized' },
    });
  });

  it('acepta un JWT de empresa y devuelve sus claims', async () => {
    const token = await signToken({
      sub: USER_ID,
      tenant_id: TENANT_ID,
      membership_id: MEMBERSHIP_ID,
      roles: ['company_admin'],
      permissions: ['employee.read', 'site.read'],
      site_ids: [SITE_ID],
      tenant_wide: true,
      employee_id: null,
      billing_status: 'active',
      read_only: false,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      user_id: USER_ID,
      claims: {
        tenant_id: TENANT_ID,
        roles: ['company_admin'],
        tenant_wide: true,
        employee_id: null,
      },
    });
  });

  it('acepta un JWT de plataforma sin tenant', async () => {
    const token = await signToken({
      sub: USER_ID,
      platform_admin: true,
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/auth/context',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      user_id: USER_ID,
      tenant_id: null,
      platform_admin: false,
    });
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const otherSecret = new TextEncoder().encode(
      'otro-secreto-otro-secreto-otro-secreto-1234',
    );
    const token = await new SignJWT({ sub: USER_ID })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(otherSecret);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(401);
  });
});
