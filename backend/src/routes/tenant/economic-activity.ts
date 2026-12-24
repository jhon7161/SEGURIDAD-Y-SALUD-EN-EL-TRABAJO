import type { FastifyPluginAsync } from 'fastify';
import {
  applyActivityProfile,
  createCriticalActivity,
  deleteCriticalActivity,
  getActivity,
  getCriticalCatalog,
  getTenantActivity,
  previewActivity,
  searchActivities,
  updateSiteActivity,
  updateTenantActivity,
} from '../../modules/tenant/economic-activity/service.js';
import {
  activityCodeParamsSchema,
  activitySearchSchema,
  applyActivityProfileSchema,
  criticalActivityParamsSchema,
  criticalActivitySchema,
  siteActivityParamsSchema,
  updateSiteActivitySchema,
  updateTenantActivitySchema,
} from '../../modules/tenant/economic-activity/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const economicActivityRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/economic-activities',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const filters = activitySearchSchema.parse(request.query);
      const result = await searchActivities(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        filters,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/economic-activities/:code',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = activityCodeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getActivity(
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
    '/sst/economic-activity',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await getTenantActivity(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/economic-activity',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = updateTenantActivitySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateTenantActivity(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
      );
      return reply.send(result);
    },
  );

  app.put(
    '/sst/economic-activity/sites/:siteId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = siteActivityParamsSchema.parse(request.params);
      const input = updateSiteActivitySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateSiteActivity(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.siteId,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/economic-activity/preview/:code',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = activityCodeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await previewActivity(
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
    '/sst/economic-activity/apply-profile',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = applyActivityProfileSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await applyActivityProfile(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      }, input);
      return reply.send(result);
    },
  );

  app.get(
    '/sst/critical-activities',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await getCriticalCatalog(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/critical-activities',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = criticalActivitySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createCriticalActivity(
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

  app.delete(
    '/sst/critical-activities/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = criticalActivityParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteCriticalActivity(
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
};

export default economicActivityRoutes;
