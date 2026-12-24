import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getAccountability } from '../../modules/tenant/sst/accountability-service.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const accountabilityQuerySchema = z.object({
  year: z.coerce
    .number()
    .int()
    .min(2000)
    .max(2100)
    .default(new Date().getFullYear()),
});

const sstAccountabilityRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/accountability',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = accountabilityQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getAccountability(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstAccountabilityRoutes;
