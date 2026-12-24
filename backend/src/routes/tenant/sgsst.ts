import type { FastifyPluginAsync } from 'fastify';
import {
  createSgsstCatalogItem,
  createSgsstRecord,
  deleteSgsstCatalogItem,
  deleteSgsstRecord,
  getSgsstComponent,
  listSgsstCatalog,
  listSgsstCatalogItems,
  listSgsstCatalogs,
  listSgsstComponentSettings,
  listSgsstRecords,
  syncSgsstComponent,
  updateSgsstCatalogItem,
  updateSgsstComponentSetting,
  updateSgsstRecord,
} from '../../modules/tenant/sgsst/service.js';
import {
  createSgsstCatalogItemSchema,
  createSgsstRecordSchema,
  sgsstCatalogItemParamsSchema,
  sgsstCatalogParamsSchema,
  sgsstComponentParamsSchema,
  sgsstRecordParamsSchema,
  sgsstRecordQuerySchema,
  updateSgsstCatalogItemSchema,
  updateSgsstComponentSettingSchema,
  updateSgsstRecordSchema,
} from '../../modules/tenant/sgsst/schemas.js';
import { tenantContext, tenantDbAnyGuard } from './guards.js';

const READ_PERMISSIONS = ['sgsst.read', 'sst.read'];
const MANAGE_PERMISSIONS = ['sgsst.manage', 'sst.manage'];

const sgsstRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sgsst/catalog',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listSgsstCatalog(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sgsst/components/:code',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstComponentParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getSgsstComponent(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sgsst/catalogs',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listSgsstCatalogs(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sgsst/catalogs/:code/items',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstCatalogParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await listSgsstCatalogItems(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sgsst/catalogs/:code/items',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstCatalogParamsSchema.parse(request.params);
      const input = createSgsstCatalogItemSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await createSgsstCatalogItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sgsst/catalog-items/:id',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstCatalogItemParamsSchema.parse(request.params);
      const input = updateSgsstCatalogItemSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await updateSgsstCatalogItem(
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

  app.delete(
    '/sgsst/catalog-items/:id',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstCatalogItemParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteSgsstCatalogItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sgsst/settings/components',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listSgsstComponentSettings(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/sgsst/settings/components/:code',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstComponentParamsSchema.parse(request.params);
      const input = updateSgsstComponentSettingSchema.parse(
        request.body ?? {},
      );
      const ctx = tenantContext(request);
      const result = await updateSgsstComponentSetting(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        input.is_active,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sgsst/records',
    tenantDbAnyGuard(READ_PERMISSIONS),
    async (request, reply) => {
      const query = sgsstRecordQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listSgsstRecords(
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

  app.post(
    '/sgsst/records',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const input = createSgsstRecordSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await createSgsstRecord(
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
    '/sgsst/records/:id',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstRecordParamsSchema.parse(request.params);
      const input = updateSgsstRecordSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await updateSgsstRecord(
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

  app.delete(
    '/sgsst/records/:id',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstRecordParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteSgsstRecord(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sgsst/components/:code/sync',
    tenantDbAnyGuard(MANAGE_PERMISSIONS),
    async (request, reply) => {
      const params = sgsstComponentParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await syncSgsstComponent(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
      );
      return reply.send(result);
    },
  );
};

export default sgsstRoutes;
