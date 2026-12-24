import type { FastifyPluginAsync } from 'fastify';
import {
  createEquipment,
  createEquipmentEvent,
  createEquipmentItem,
  deleteEquipmentEvent,
  deleteEquipmentItem,
  listEquipment,
  listEquipmentEvents,
  listEquipmentExpirations,
  listEquipmentItems,
  updateEquipment,
  updateEquipmentItem,
} from '../../modules/tenant/sst/equipment-service.js';
import {
  createEquipmentEventSchema,
  createEquipmentItemSchema,
  createEquipmentSchema,
  equipmentEventParamsSchema,
  equipmentExpirationsQuerySchema,
  equipmentItemParamsSchema,
  equipmentParamsSchema,
  equipmentQuerySchema,
  updateEquipmentItemSchema,
  updateEquipmentSchema,
} from '../../modules/tenant/sst/equipment-schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstEquipmentRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/equipment',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = equipmentQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listEquipment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          search: query.search,
          siteId: query.site_id,
          areaId: query.area_id,
          status: query.status,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/equipment/expirations',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = equipmentExpirationsQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listEquipmentExpirations(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/equipment/:id/items',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = equipmentParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await listEquipmentItems(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/equipment/:id/items',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentParamsSchema.parse(request.params);
      const input = createEquipmentItemSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEquipmentItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/equipment/:id/items/:itemId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentItemParamsSchema.parse(request.params);
      const input = updateEquipmentItemSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEquipmentItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        params.itemId,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/equipment/:id/items/:itemId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentItemParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEquipmentItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        params.itemId,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/equipment',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createEquipmentSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEquipment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/equipment/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentParamsSchema.parse(request.params);
      const input = updateEquipmentSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEquipment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/equipment/events',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = request.query as {
        equipment_id?: string;
        kind?: string;
        limit?: string;
      };
      const ctx = tenantContext(request);
      const result = await listEquipmentEvents(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          equipmentId: query.equipment_id,
          kind: query.kind as
            | 'inspection'
            | 'maintenance'
            | 'movement'
            | 'retirement'
            | undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/equipment/:id/events',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentParamsSchema.parse(request.params);
      const input = createEquipmentEventSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEquipmentEvent(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.delete(
    '/sst/equipment/:id/events/:eventId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = equipmentEventParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEquipmentEvent(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        params.eventId,
      );
      return reply.send(result);
    },
  );
};

export default sstEquipmentRoutes;
