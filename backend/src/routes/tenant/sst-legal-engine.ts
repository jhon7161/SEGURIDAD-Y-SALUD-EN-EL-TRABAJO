import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ecosystemYearQuerySchema } from '../../modules/tenant/sst/ecosystem-schemas.js';
import {
  deleteLegalOverride,
  getLegalEngine,
  getLegalNormVersions,
  getLegalOverrideHistory,
  getLegalRequirementVersions,
  legalNormInputSchema,
  legalNormKeySchema,
  legalOverrideInputSchema,
  legalRequirementInputSchema,
  legalRequirementKeySchema,
  setLegalOverride,
  upsertLegalNorm,
  upsertLegalRequirement,
} from '../../modules/tenant/sst/legal-engine.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const normParamsSchema = z.object({ normKey: legalNormKeySchema });
const requirementParamsSchema = z.object({
  requirementKey: legalRequirementKeySchema,
});
const overrideParamsSchema = z.object({
  targetType: z.enum(['norm', 'requirement']),
  targetKey: z.string().trim().min(2).max(160),
});

const sstLegalEngineRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/legal-engine',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = ecosystemYearQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getLegalEngine(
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

  app.put(
    '/sst/legal-engine/norms/:normKey',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = normParamsSchema.parse(request.params);
      const input = legalNormInputSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await upsertLegalNorm(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.normKey,
        input,
      );
      return reply.send(result);
    },
  );

  app.put(
    '/sst/legal-engine/requirements/:requirementKey',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = requirementParamsSchema.parse(request.params);
      const input = legalRequirementInputSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await upsertLegalRequirement(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.requirementKey,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/legal-engine/norms/:normKey/versions',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = normParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getLegalNormVersions(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.normKey,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/legal-engine/requirements/:requirementKey/versions',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = requirementParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getLegalRequirementVersions(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.requirementKey,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/legal-engine/overrides/history',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await getLegalOverrideHistory(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/legal-engine/overrides',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = legalOverrideInputSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await setLegalOverride(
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

  app.delete(
    '/sst/legal-engine/overrides/:targetType/:targetKey',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = overrideParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteLegalOverride(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.targetType,
        params.targetKey,
      );
      return reply.send(result);
    },
  );
};

export default sstLegalEngineRoutes;
