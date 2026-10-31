import type { FastifyPluginAsync } from 'fastify';
import {
  applyRelocation,
  cancelRelocation,
  createRelocation,
  getRelocationContext,
  listRelocations,
} from '../../modules/tenant/relocations/service.js';
import {
  createRelocationSchema,
  relocationContextQuerySchema,
  relocationListQuerySchema,
  relocationParamsSchema,
} from '../../modules/tenant/relocations/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const relocationRoutes: FastifyPluginAsync = async (app) => {
  app.get('/relocations', tenantDbGuard('sst.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = relocationListQuerySchema.parse(request.query);
    const result = await listRelocations(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      {
        status: query.status,
        employeeId: query.employee_id,
        search: query.search,
      },
    );
    return reply.send(result);
  });

  app.get(
    '/relocations/context',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = relocationContextQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getRelocationContext(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        {
          employeeId: query.employee_id,
          destinationSiteId: query.destination_site_id,
          destinationAreaId: query.destination_area_id,
          destinationPositionId: query.destination_position_id,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/relocations',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createRelocationSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createRelocation(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/relocations/:id/apply',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = relocationParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await applyRelocation(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/relocations/:id/cancel',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = relocationParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await cancelRelocation(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default relocationRoutes;
