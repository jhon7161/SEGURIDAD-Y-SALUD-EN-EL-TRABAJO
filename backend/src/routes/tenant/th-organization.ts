import type { FastifyPluginAsync } from 'fastify';
import {
  createArea,
  createPosition,
  deleteArea,
  deletePlantNeed,
  deletePosition,
  listAreas,
  listPlantNeeds,
  listPositions,
  updateArea,
  updatePosition,
  upsertPlantNeed,
} from '../../modules/th/organization/service.js';
import { getPosition360 } from '../../modules/tenant/employees/position-360-service.js';
import { getOrganizationOverview } from '../../modules/th/organization/overview-service.js';
import {
  areaSchema,
  needSchema,
  paramsSchema,
  positionSchema,
} from '../../modules/th/organization/schemas.js';
import { tenantCompanyAdminGuard, tenantContext, tenantDbGuard } from './guards.js';

const thOrganizationRoutes: FastifyPluginAsync = async (app) => {
  app.get('/th/areas', tenantDbGuard('area.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    return reply.send(await listAreas(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }));
  });
  app.post('/th/areas', tenantCompanyAdminGuard('area.create'), async (request, reply) => {
    const input = areaSchema.parse(request.body);
    const ctx = tenantContext(request);
    return reply.status(201).send(await createArea(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, input));
  });
  app.patch('/th/areas/:id', tenantDbGuard('area.update'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const input = areaSchema.partial().parse(request.body);
    const ctx = tenantContext(request);
    return reply.send(await updateArea(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, input));
  });
  app.delete('/th/areas/:id', tenantDbGuard('area.delete'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const ctx = tenantContext(request);
    return reply.send(await deleteArea(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id));
  });

  app.get('/th/positions', tenantDbGuard('position.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    return reply.send(await listPositions(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }));
  });
  app.get('/th/organization/overview', tenantDbGuard('area.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const result = await getOrganizationOverview(app.db, {
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      requestId: ctx.requestId,
    });
    return reply.header('Cache-Control', 'no-store').send(result);
  });
  app.get('/th/positions/:id/360', tenantDbGuard('position.read'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const result = await getPosition360(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
    );
    return reply.header('Cache-Control', 'no-store').send(result);
  });
  app.post('/th/positions', tenantDbGuard('position.manage'), async (request, reply) => {
    const input = positionSchema.parse(request.body);
    const ctx = tenantContext(request);
    return reply.status(201).send(await createPosition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, input));
  });
  app.patch('/th/positions/:id', tenantDbGuard('position.manage'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const input = positionSchema.partial().parse(request.body);
    const ctx = tenantContext(request);
    return reply.send(await updatePosition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, input));
  });
  app.delete('/th/positions/:id', tenantDbGuard('position.manage'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const ctx = tenantContext(request);
    return reply.send(await deletePosition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id));
  });

  app.get('/th/plant-needs', tenantDbGuard('area.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    return reply.send(await listPlantNeeds(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }));
  });
  app.post('/th/plant-needs', tenantDbGuard('area.create'), async (request, reply) => {
    const input = needSchema.parse(request.body);
    const ctx = tenantContext(request);
    return reply.status(201).send(await upsertPlantNeed(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, input));
  });
  app.delete('/th/plant-needs/:id', tenantDbGuard('area.delete'), async (request, reply) => {
    const params = paramsSchema.parse(request.params);
    const ctx = tenantContext(request);
    return reply.send(await deletePlantNeed(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id));
  });
};

export default thOrganizationRoutes;
