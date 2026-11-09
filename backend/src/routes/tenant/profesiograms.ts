import type { FastifyPluginAsync } from 'fastify';
import {
  createParaclinicalExam,
  getProfesiogramOverview,
  saveProfesiogram,
} from '../../modules/tenant/profesiograms/service.js';
import {
  createParaclinicalExamSchema,
  profesiogramQuerySchema,
  saveProfesiogramSchema,
} from '../../modules/tenant/profesiograms/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const profesiogramRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/profesiograms',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = profesiogramQuerySchema.parse(request.query);
      const result = await getProfesiogramOverview(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.position_id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/profesiograms',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = saveProfesiogramSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await saveProfesiogram(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/profesiograms/paraclinicals',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createParaclinicalExamSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createParaclinicalExam(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );
};

export default profesiogramRoutes;
