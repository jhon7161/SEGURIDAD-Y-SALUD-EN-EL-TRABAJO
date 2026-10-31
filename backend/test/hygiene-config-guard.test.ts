import { SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { createFakePool, ok, type FakeQueryHandler } from './helpers/fake-db.js';

const TENANT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_ID = '99999999-9999-4999-8999-999999999999';
const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

const queries: string[] = [];
const fakeHandler: FakeQueryHandler = (sql) => {
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
    return ok();
  }
  if (sql.includes('set_tenant_context')) {
    return ok();
  }
  if (sql.includes("r.code = 'company_admin'")) {
    queries.push(sql);
    return ok([{ allowed: false }]);
  }
  throw new Error(`SQL inesperado en la prueba: ${sql}`);
};
const fake = createFakePool(fakeHandler);
let app: FastifyInstance;

async function token(): Promise<string> {
  return new SignJWT({
    sub: USER_ID,
    tenant_id: TENANT_ID,
    permissions: ['sst.read', 'sst.manage'],
    roles: ['sst_manager'],
    tenant_wide: true,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(USER_ID)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(jwtSecret);
}

beforeAll(async () => {
  app = await buildApp({ pool: fake.pool });
});

afterAll(async () => {
  await app.close();
});

describe('hygiene configuration authorization', () => {
  it('rechaza a un usuario que no es company_admin aunque tenga sst.manage', async () => {
    const response = await app.inject({
      method: 'PUT',
      url: '/v1/tenant/sst/hygiene/config',
      headers: { authorization: `Bearer ${await token()}` },
      payload: { enabled: ['noise'] },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.message).toContain(
      'Solo el administrador de la empresa',
    );
    expect(queries.length).toBeGreaterThan(0);
  });
});
