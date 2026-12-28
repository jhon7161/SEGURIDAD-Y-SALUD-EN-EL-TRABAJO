import { returnReview } from '../../modules/tenant/sst/return-review.js';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  getMonthlyWorkHours,
  getYearWorkHours,
} from '../../modules/tenant/sst/indicator-service.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const monthlyHoursQuerySchema = z.union([
  z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/),
  }),
  z.object({
    year: z.coerce.number().int().min(2000).max(2100),
  }),
]);

const sstIndicatorRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/indicators/return-review/:year',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const { year } = z
        .object({ year: z.coerce.number().int().min(2000).max(2100) })
        .parse(request.params);
      const data = await returnReview(app.db, tenantContext(request), year);
      return reply.header('Cache-Control', 'no-store').send(data);
    },
  );
  app.get(
    '/sst/indicators/monthly-hours',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = monthlyHoursQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const actor = {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      };
      if ('year' in query) {
        const result = await getYearWorkHours(app.db, actor, query.year);
        return reply.header('Cache-Control', 'no-store').send(result);
      }
      const result = await getMonthlyWorkHours(app.db, actor, query.month);
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstIndicatorRoutes;
