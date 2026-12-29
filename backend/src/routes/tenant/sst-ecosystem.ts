import type { FastifyPluginAsync } from 'fastify';
import {
  closeEcosystemCycle,
  getCoverageRules,
  getEcosystemCoverage,
  getEcosystemOverview,
  getEcosystemStandard,
  listEcosystemStandards,
  publishEcosystemCycle,
  removeCoverageRule,
  saveCoverageRule,
  saveEcosystemDesign,
} from '../../modules/tenant/sst/ecosystem-service.js';
import {
  coverageRuleInputSchema,
  ecosystemCodeParamsSchema,
  ecosystemDesignSchema,
  ecosystemYearQuerySchema,
  ecosystemYearSchema,
} from '../../modules/tenant/sst/ecosystem-schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstEcosystemRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/ecosystem/overview',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = ecosystemYearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getEcosystemOverview(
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

  app.get(
    '/sst/ecosystem/standards',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = ecosystemYearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listEcosystemStandards(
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

  app.get(
    '/sst/ecosystem/coverage',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = ecosystemYearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getEcosystemCoverage(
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

  app.get(
    '/sst/ecosystem/coverage-rules',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await getCoverageRules(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/ecosystem/coverage-rules/:code',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = ecosystemCodeParamsSchema.parse(request.params);
      const input = coverageRuleInputSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await saveCoverageRule(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/ecosystem/coverage-rules/:code',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = ecosystemCodeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await removeCoverageRule(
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

  app.get(
    '/sst/ecosystem/standards/:code',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = ecosystemCodeParamsSchema.parse(request.params);
      const query = ecosystemYearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getEcosystemStandard(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        query.year ?? new Date().getFullYear(),
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/ecosystem/cycles/:year/design',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = ecosystemYearSchema.parse(request.params);
      const input = ecosystemDesignSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await saveEcosystemDesign(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.year,
        input,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/ecosystem/cycles/:year/publish',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = ecosystemYearSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await publishEcosystemCycle(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.year,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/ecosystem/cycles/:year/close',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = ecosystemYearSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await closeEcosystemCycle(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.year,
      );
      return reply.send(result);
    },
  );
};

export default sstEcosystemRoutes;
