import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;

beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); });

describe('recruitment routes', () => {
  it('requisitions requiere auth', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/tenant/recruitment/requisitions' });
    expect(r.statusCode).toBe(401);
  });
  it('vacancies requiere auth', async () => {
    const r = await app.inject({ method: 'GET', url: '/v1/tenant/recruitment/vacancies' });
    expect(r.statusCode).toBe(401);
  });
  // El endpoint público de vacantes requiere base de datos real;
  // se valida en pruebas de integración con Supabase.
});
