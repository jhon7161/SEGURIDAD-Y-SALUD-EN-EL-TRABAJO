import { SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

const levelRows = [
  {
    level: 'aceptable',
    min_score: 1,
    max_score: 4,
    color: '#22c55e',
    interpretation: 'Aceptable',
    requires_action: false,
  },
  {
    level: 'importante',
    min_score: 15,
    max_score: 19,
    color: '#ef4444',
    interpretation: 'Importante',
    requires_action: true,
  },
];

const hazardRows = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'BIO-M03',
    name: 'Manipulación manual de cargas',
    factor: 'biomecanico',
    description: 'Levantamiento de cargas',
  },
];

const assessmentRows = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    site_id: null,
    area_id: null,
    position_id: null,
    hazard_id: hazardRows[0]!.id,
    hazard_code: 'BIO-M03',
    hazard_name: 'Manipulación manual de cargas',
    factor: 'biomecanico',
    area_name: null,
    position_name: null,
    site_name: null,
    process: null,
    task: 'Levantar cajas',
    exposure_route: null,
    workers_exposed: 1,
    probability: 4,
    consequence: 4,
    risk_score: 16,
    risk_level: 'importante',
    existing_controls: null,
    evaluation_date: '2026-10-29',
    review_date: null,
    status: 'activo',
    notes: null,
    control_count: 0,
  },
];

const fakeHandler: FakeQueryHandler = (sql, params) => {
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return ok();
  if (sql.includes('set_tenant_context')) return ok();
  if (
    sql.includes('FROM sst.risk_matrix_levels') &&
    sql.includes('FROM sst.hazard_catalog')
  ) {
    return ok([{ manage: allowManage, levels: levelRows, hazards: hazardRows }]);
  }
  if (sql.includes('app.has_permission(')) {
    const permission = params?.[0];
    return ok([{ allowed: permission === 'sst.manage' ? allowManage : true }]);
  }
  if (sql.includes('FROM sst.risk_matrix_levels')) return ok(levelRows);
  if (sql.includes('FROM sst.hazard_catalog')) return ok(hazardRows);
  if (sql.includes('FROM sst.risk_assessments r')) return ok(assessmentRows);
  if (sql.includes('AS risk_count')) {
    return ok([
      {
        risk_count: 1,
        control_count: 1,
        participant_names: ['Ana Pérez'],
      },
    ]);
  }
  if (
    sql.includes('SELECT id, status, payload') &&
    sql.includes('FROM sst.standard_records')
  ) {
    return ok([]);
  }
  if (sql.includes('INSERT INTO sst.standard_records')) {
    return ok([{ id: '44444444-4444-4444-8444-444444444444' }]);
  }
  if (sql.includes('INSERT INTO sst.standard_record_history')) return ok();
  throw new Error(`SQL inesperado en la prueba: ${sql}`);
};

const fake = createFakePool(fakeHandler);
let app: FastifyInstance;
let allowManage = true;

async function token(permissions: string[] = ['sst.read', 'sst.manage']) {
  return new SignJWT({
    tenant_id: TENANT_ID,
    permissions,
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

describe('API SST · matriz de riesgos y validaciones', () => {
  it('expone la matriz GTC 45 con niveles, peligros y evaluación', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/risk-matrix',
      headers: { authorization: `Bearer ${await token()}` },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.levels).toHaveLength(2);
    expect(body.hazards).toHaveLength(1);
    expect(body.assessments[0]).toMatchObject({
      hazard_code: 'BIO-M03',
      risk_score: 16,
      risk_level: 'importante',
    });
    expect(body.summary.total).toBe(1);
  });

  it('consulta una valoración por empresa e ID sin modificar el estándar de participación', async () => {
    const start = fake.queries.length;
    const id = assessmentRows[0]!.id;
    const response = await app.inject({
      method: 'GET',
      url: '/v1/tenant/sst/risk-matrix?assessment_id=' + id,
      headers: { authorization: `Bearer ${await token()}` },
    });
    expect(response.statusCode).toBe(200);
    const queries = fake.queries.slice(start);
    const assessment = queries.find(q => q.sql.includes('FROM sst.risk_assessments r'));
    expect(assessment?.sql).toContain('r.id = $2');
    expect(assessment?.params).toEqual([TENANT_ID, id]);
    expect(queries.some(q => q.sql.includes('INSERT INTO sst.standard_records'))).toBe(false);
  });

  it('rechaza un riesgo sin área ni cargo', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sst/risk-assessments',
      headers: { authorization: `Bearer ${await token()}` },
      payload: {
        hazard_id: hazardRows[0]!.id,
        task: 'Levantar cajas',
        probability: 4,
        consequence: 4,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('bad_request');
  });

  it('rechaza la identificación biométrica sin colaborador ni documento', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sst/biometric/identify',
      headers: { authorization: `Bearer ${await token()}` },
      payload: { device_id: 'TEST-DEVICE' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('bad_request');
  });

  it('exige permiso sst.manage para registrar una entrega', async () => {
    allowManage = false;
    const response = await app.inject({
      method: 'POST',
      url: '/v1/tenant/sst/epp/deliveries',
      headers: { authorization: `Bearer ${await token(['sst.read'])}` },
      payload: {},
    });
    allowManage = true;

    expect(response.statusCode).toBe(403);
  });
});
