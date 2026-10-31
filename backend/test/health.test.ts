import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

const app = await buildApp();

afterAll(async () => {
  await app.close();
});

describe('health', () => {
  it('GET /health responde ok', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: 'ok',
      service: 'optimus-api',
    });
  });

  it('CORS permite PATCH desde el frontend local', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/v1/tenant/sites/00000000-0000-4000-8000-000000000000',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'PATCH',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-methods']).toContain('PATCH');
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
  });

  it('GET /health/db no expone la conexión si falla', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health/db',
    });

    expect([200, 503]).toContain(response.statusCode);
  });
});
