import { describe, expect, it } from 'vitest';
import { productionConfigIssues } from '../src/config/env.js';

const valid = {
  SUPABASE_URL: 'https://proyecto.supabase.co',
  APP_PUBLIC_URL: 'https://app.vamostio.com',
  APP_BASE_DOMAIN: 'vamostio.com',
  CORS_ORIGINS: 'https://app.vamostio.com',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
};

describe('configuracion de produccion', () => {
  it('acepta URL publicas HTTPS y CORS explicito', () => {
    expect(productionConfigIssues(valid)).toEqual([]);
  });

  it('rechaza localhost, HTTP y comodines en CORS', () => {
    for (const cors of [
      'http://localhost:5173',
      'https://*.vamostio.com',
      '*',
      'https://app.vamostio.com,http://127.0.0.1:5173',
      '',
    ]) {
      expect(productionConfigIssues({ ...valid, CORS_ORIGINS: cors }).length)
        .toBeGreaterThan(0);
    }
  });

  it('exige Supabase publico y service role en produccion', () => {
    expect(
      productionConfigIssues({
        ...valid,
        SUPABASE_URL: 'https://localhost:54321',
      }),
    ).toContain(
      'SUPABASE_URL debe ser una URL HTTPS pública en producción.',
    );
    expect(
      productionConfigIssues({
        ...valid,
        APP_PUBLIC_URL: 'http://app.vamostio.com',
      }),
    ).toContain(
      'APP_PUBLIC_URL debe ser una URL HTTPS pública en producción.',
    );
    expect(
      productionConfigIssues({
        ...valid,
        APP_BASE_DOMAIN: 'https://vamostio.com',
      }),
    ).toContain(
      'APP_BASE_DOMAIN debe ser un dominio público sin esquema en producción.',
    );
    expect(
      productionConfigIssues({ ...valid, SUPABASE_SERVICE_ROLE_KEY: '' }),
    ).toContain(
      'SUPABASE_SERVICE_ROLE_KEY es obligatoria en producción para gestionar cuentas y restablecimientos.',
    );
  });
});
