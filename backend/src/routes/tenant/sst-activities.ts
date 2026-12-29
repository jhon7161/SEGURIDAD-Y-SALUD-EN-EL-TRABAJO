import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  activityExecutionInputSchema,
  createActivityExecution,
  listActivities,
} from '../../modules/tenant/sst/activity-service.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const yearQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

const activityParamsSchema = z.object({
  id: z.string().uuid(),
});

const sstActivitiesRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/activities',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = yearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listActivities(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.year ?? new Date().getFullYear(),
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/activities/:id/executions',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = activityParamsSchema.parse(request.params);
      const input = activityExecutionInputSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await createActivityExecution(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.code(201).send(result);
    },
  );
};

export default sstActivitiesRoutes;
