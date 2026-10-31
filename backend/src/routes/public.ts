import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { AppError } from '../lib/errors.js';
import {
  getPlatformPage,
  getPublicPlans,
  getTenantLogin,
  getTenantPage,
} from '../modules/public/service.js';
import { applyToVacancy, listPublicVacancies } from '../modules/tenant/recruitment/service.js';
import { applySchema } from '../modules/tenant/recruitment/schemas.js';
import { getSupabaseAdmin } from '../lib/supabase.js';
import {
  publicPageParamsSchema,
  publicTenantParamsSchema,
} from '../modules/public/schemas.js';

const publicRoutes: FastifyPluginAsync = async (app) => {
  app.get('/platform-pages/:slug', async (request, reply) => {
    const params = publicPageParamsSchema.parse(request.params);
    const page = await getPlatformPage(app.db, params.slug);
    return reply
      .header('Cache-Control', 'public, max-age=60')
      .send(page);
  });

  app.get('/tenants/:slug/login', async (request, reply) => {
    const params = publicTenantParamsSchema.parse(request.params);
    const login = await getTenantLogin(app.db, params.slug);
    return reply
      .header('Cache-Control', 'public, max-age=60')
      .send(login);
  });

  app.get('/tenants/:slug', async (request, reply) => {
    const params = publicTenantParamsSchema.parse(request.params);
    const page = await getTenantPage(app.db, params.slug);
    return reply
      .header('Cache-Control', 'public, max-age=60')
      .send(page);
  });

  app.get('/tenants/:slug/vacancies', async (request, reply) => {
    const params = publicTenantParamsSchema.parse(request.params);
    const r = await listPublicVacancies(app.db, params.slug);
    return reply
      .header('Cache-Control', 'public, max-age=60')
      .send(r);
  });

  app.post('/tenants/:slug/vacancies/:vacancySlug/apply', async (request, reply) => {
    const params = z.object({ slug: z.string(), vacancySlug: z.string() }).parse(request.params);
    const input = applySchema.parse(request.body);
    const r = await applyToVacancy(app.db, params.slug, params.vacancySlug, input);
    return reply.status(201).send(r);
  });

  app.post('/tenants/:slug/upload-resume', async (request, reply) => {
    const params = z.object({ slug: z.string() }).parse(request.params);
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError('internal_error', 'Storage no configurado', 500);
    }
    const path = `resumes/${params.slug}/${randomUUID()}.pdf`;
    const { data, error } = await supabase.storage
      .from('employee-documents')
      .createSignedUploadUrl(path);
    if (error || !data) {
      throw new AppError('bad_request', `No se pudo generar URL de carga: ${error?.message ?? 'sin datos'}`, 400);
    }
    return reply.send({ path, signed_url: data.signedUrl, token: data.token });
  });

  app.get('/plans', async (_request, reply) => {
    const plans = await getPublicPlans(app.db);
    return reply
      .header('Cache-Control', 'public, max-age=300')
      .send(plans);
  });
};

export default publicRoutes;
