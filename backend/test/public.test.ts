import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import {
  createFakePool,
  ok,
  type FakeQueryHandler,
} from './helpers/fake-db.js';

const platformPageRow = {
  slug: 'inicio',
  title: 'VAMOSTIO',
  description: 'Plataforma SST',
  content: { hero: 'Cumple, protege y crece' },
  seo: { title: 'VAMOSTIO' },
  published_at: new Date('2026-10-24T12:00:00.000Z'),
};

const tenantPageRow = {
  slug: 'acme-sas',
  title: 'Acme',
  description: 'Seguridad y salud en el trabajo',
  content: { hero: 'Bienvenido' },
  seo: { title: 'Acme' },
  published_at: new Date('2026-10-24T12:00:00.000Z'),
  display_name: 'Acme S.A.S.',
  logo_url: null,
  primary_color: '#1f6feb',
  city: 'Bogotá',
  department: 'Cundinamarca',
  branding: { primary_color: '#1f6feb' },
  contact: { email: 'contacto@acme.test' },
  social: { linkedin: 'https://linkedin.com/company/acme' },
  login_message: 'Acceso para colaboradores',
};

const tenantLoginRow = {
  slug: 'acme-sas',
  display_name: 'Acme S.A.S.',
  logo_url: null,
  primary_color: '#1f6feb',
  status: 'active',
  branding: { primary_color: '#1f6feb' },
  login_message: 'Acceso para colaboradores',
};

let tenantExists = true;
let loginExists = true;

const fakeHandler: FakeQueryHandler = (sql) => {
  if (sql.includes('app.get_public_platform_page(')) {
    return ok([platformPageRow]);
  }

  if (sql.includes('app.get_public_tenant_page(')) {
    return ok(tenantExists ? [tenantPageRow] : []);
  }

  if (sql.includes('app.get_public_tenant_login(')) {
    return ok(loginExists ? [tenantLoginRow] : []);
  }

  if (sql.includes('FROM public.platform_pages')) {
    return ok([platformPageRow]);
  }

  if (sql.includes('FROM public.tenant_pages')) {
    return ok(tenantExists ? [tenantPageRow] : []);
  }

  if (sql.includes('FROM public.tenant_login')) {
    return ok(loginExists ? [tenantLoginRow] : []);
  }

  if (sql.includes('FROM public.plan_prices')) {
    return ok([
      {
        plan_code: 'basic',
        min_users: 1,
        max_users: 10,
        monthly_price_cop: '100000.00',
        annual_price_cop: '1000000.00',
      },
    ]);
  }

  if (sql.includes('FROM public.plan_eligibility')) {
    return ok([
      {
        plan_code: 'basic',
        min_workers: 1,
        max_workers: 10,
        risk_levels: ['I', 'II', 'III'],
        standards_count: 7,
      },
    ]);
  }

  if (sql.includes('FROM public.plans')) {
    return ok([
      {
        code: 'basic',
        name: 'Básico',
        description: 'Plan básico',
        standards_count: 7,
      },
    ]);
  }

  throw new Error(`SQL inesperado en la prueba: ${sql}`);
};

const fake = createFakePool(fakeHandler);
let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({ pool: fake.pool });
});

afterAll(async () => {
  await app.close();
});

describe('public routes', () => {
  it('devuelve una página de plataforma publicada sin autenticación', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/public/platform-pages/inicio',
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toContain('public');
    expect(response.json()).toMatchObject({
      slug: 'inicio',
      title: 'VAMOSTIO',
    });
  });

  it('devuelve planes, precios y elegibilidad pública', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/public/plans',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      plans: [{ code: 'basic', standards_count: 7 }],
      prices: [{ plan_code: 'basic', min_users: 1 }],
      eligibility: [{ plan_code: 'basic', standards_count: 7 }],
    });
  });

  it('devuelve la página pública de una empresa por slug', async () => {
    tenantExists = true;
    const response = await app.inject({
      method: 'GET',
      url: '/v1/public/tenants/acme-sas',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      slug: 'acme-sas',
      display_name: 'Acme S.A.S.',
      city: 'Bogotá',
    });
  });

  it('devuelve la marca del login de empresa', async () => {
    loginExists = true;
    const response = await app.inject({
      method: 'GET',
      url: '/v1/public/tenants/acme-sas/login',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      slug: 'acme-sas',
      login_path: '/empresa/acme-sas/login',
      login_message: 'Acceso para colaboradores',
    });
  });

  it('oculta una empresa inexistente con 404', async () => {
    tenantExists = false;
    loginExists = false;

    const page = await app.inject({
      method: 'GET',
      url: '/v1/public/tenants/otra-empresa',
    });
    const login = await app.inject({
      method: 'GET',
      url: '/v1/public/tenants/otra-empresa/login',
    });

    tenantExists = true;
    loginExists = true;

    expect(page.statusCode).toBe(404);
    expect(page.json()).toMatchObject({ error: { code: 'not_found' } });
    expect(login.statusCode).toBe(404);
    expect(login.json()).toMatchObject({ error: { code: 'not_found' } });
  });

  it('rechaza un slug inválido antes de consultar', async () => {
    const before = fake.queries.length;
    const response = await app.inject({
      method: 'GET',
      url: '/v1/public/tenants/A',
    });

    expect(response.statusCode).toBe(400);
    expect(fake.queries.length).toBe(before);
  });
});
