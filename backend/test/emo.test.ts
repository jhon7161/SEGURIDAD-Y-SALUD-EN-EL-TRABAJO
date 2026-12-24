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

const jwtSecret = new TextEncoder().encode(
  process.env.SUPABASE_JWT_SECRET ?? '',
);

const examRow = {
  id: '11111111-1111-4111-8111-111111111111',
  employee_id: '22222222-2222-4222-8222-222222222222',
  employee_name: 'Ana Pérez',
  document_number: '10203040',
  site_id: null,
  site_name: 'Sede Principal',
  area_id: null,
  area_name: 'Enfermería',
  exam_type: 'periodica',
  status: 'pending',
  scheduled_date: '2026-11-10',
  performed_date: null,
  provider_name: null,
  concept: null,
  result_summary: null,
  document_path: null,
  next_exam_date: null,
  notes: null,
  active_restrictions: 1,
  created_at: '2026-10-28T12:00:00.000Z',
};

const recommendationRow = {
  id: '33333333-3333-4333-8333-333333333333',
  exam_id: examRow.id,
  employee_id: examRow.employee_id,
  employee_name: examRow.employee_name,
  kind: 'restriction',
  description: 'No levantar cargas mayores a 10 kg',
  is_permanent: false,
  start_date: '2026-10-01',
  end_date: '2026-12-31',
  status: 'active',
  notes: null,
  created_at: '2026-10-28T12:00:00.000Z',
};

let permissionAllowed = true;
let medicalLevel: 'full' | 'self' | 'status' = 'full';
const listQueries: { sql: string; params?: unknown[] }[] = [];

const fakeHandler: FakeQueryHandler = (sql, params) => {
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
    return ok();
  }

  if (sql.includes('set_tenant_context')) {
    return ok();
  }

  if (sql.includes('AS full')) {
    return ok([
      {
        full: medicalLevel === 'full',
        self: medicalLevel === 'self',
        status: medicalLevel === 'status',
      },
    ]);
  }

  if (sql.includes('app.has_permission(')) {
    return ok([{ allowed: permissionAllowed }]);
  }

  if (sql.includes('FROM sst.occupational_exams x')) {
    listQueries.push({ sql, params });
    return ok([examRow]);
  }

  if (sql.includes('FROM sst.occupational_recommendations r')) {
    listQueries.push({ sql, params });
    return ok([recommendationRow]);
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

async function token(permissions: string[] = ['sst.read', 'sst.manage']) {
  return signToken({
    sub: USER_ID,
    tenant_id: TENANT_ID,
    permissions,
    tenant_wide: true,
  });
}

beforeAll(async () => {
  app = await buildApp({ pool: fake.pool });
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  permissionAllowed = true;
  medicalLevel = 'full';
  listQueries.length = 0;
});

describe('EMO list filters', () => {
  it('traduce los filtros de la lista de exámenes a la consulta', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-exams?employee_search=ana&exam_type=periodica&concept=apto&pending=true&with_restrictions=true&with_recommendations=true',
      headers: { authorization: `Bearer ${await token()}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ items: [examRow], access: 'full' });

    const { sql, params } = listQueries[0]!;
    expect(params).toEqual([
      TENANT_ID,
      '%ana%',
      'periodica',
      'apto',
    ]);
    expect(sql).toContain("COALESCE(e.first_name, '') ILIKE $2");
    expect(sql).toContain('x.exam_type = $3::app.emo_type');
    expect(sql).toContain('x.concept = $4::app.emo_concept');
    expect(sql).toContain("x.status IN ('pending','scheduled')");
    expect(sql).toContain('x.next_exam_date <= CURRENT_DATE');
    expect(sql).toContain("rr.kind = 'restriction'");
    expect(sql).toContain("rr.kind = 'recommendation'");
    expect(sql).toContain('rr.end_date >= CURRENT_DATE');
    expect(sql).toContain(
      'DISTINCT ON (COALESCE(x.employee_id, x.candidate_id))',
    );
    expect(sql).toContain('AS active_restrictions');
  });

  it('filtra recomendaciones por tipo y estado', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-recommendations?kind=restriction&status=active',
      headers: { authorization: `Bearer ${await token(['sst.read'])}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      items: [recommendationRow],
      access: 'full',
    });

    const { sql, params } = listQueries[0]!;
    expect(params).toEqual([TENANT_ID, 'restriction', 'active']);
    expect(sql).toContain('r.kind = $2::app.recommendation_kind');
    expect(sql).toContain('END = $3');
  });

  it('redacta el detalle clínico cuando solo hay sst.medical.status', async () => {
    medicalLevel = 'status';

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-exams',
      headers: {
        authorization: `Bearer ${await token(['sst.read', 'sst.medical.status'])}`,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().access).toBe('status');
    const { sql } = listQueries[0]!;
    expect(sql).toContain('NULL::text AS concept');
    expect(sql).not.toContain('x.concept::text AS concept');
    expect(sql).not.toContain('x.document_path');
  });

  it('rechaza filtros clínicos en el nivel status', async () => {
    medicalLevel = 'status';

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-exams?concept=apto',
      headers: {
        authorization: `Bearer ${await token(['sst.read', 'sst.medical.status'])}`,
      },
    });

    expect(response.statusCode).toBe(403);
    expect(listQueries).toHaveLength(0);
  });

  it('limita el nivel self al propio colaborador', async () => {
    medicalLevel = 'self';

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-exams',
      headers: {
        authorization: `Bearer ${await token(['sst.read', 'sst.medical.self'])}`,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().access).toBe('self');
    const { sql } = listQueries[0]!;
    expect(sql).toContain('x.employee_id = app.current_employee_id()');
  });

  it('rechaza la consulta sin permiso sst.read', async () => {
    permissionAllowed = false;

    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/occupational-exams',
      headers: { authorization: `Bearer ${await token(['employee.read'])}` },
    });

    expect(response.statusCode).toBe(403);
    expect(listQueries).toHaveLength(0);
  });
});
