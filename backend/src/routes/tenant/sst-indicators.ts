import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getMonthlyWorkHours } from '../../modules/tenant/sst/indicator-service.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const monthlyHoursQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
});

const sstIndicatorRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/indicators/monthly-hours',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = monthlyHoursQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getMonthlyWorkHours(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.month,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstIndicatorRoutes;
