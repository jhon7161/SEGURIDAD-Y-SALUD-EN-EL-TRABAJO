import type { FastifyPluginAsync } from 'fastify';
import {
  getMinistryPackage,
  getStandardWorkspace,
  overrideStandardStatus,
  saveStandardRecord,
} from '../../modules/tenant/sst/workspace-service.js';
import {
  overrideStandardSchema,
  saveStandardRecordSchema,
  workspaceParamsSchema,
  workspaceQuerySchema,
} from '../../modules/tenant/sst/workspace-schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstWorkspaceRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/standards/:code/workspace',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = workspaceParamsSchema.parse(request.params);
      const query = workspaceQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getStandardWorkspace(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/standards/:code/record',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = workspaceParamsSchema.parse(request.params);
      const query = workspaceQuerySchema.parse(request.query);
      const input = saveStandardRecordSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await saveStandardRecord(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        input,
        query.year,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/standards/:code/override',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = workspaceParamsSchema.parse(request.params);
      const input = overrideStandardSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await overrideStandardStatus(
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

  app.get(
    '/sst/standards/:code/ministry-package',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = workspaceParamsSchema.parse(request.params);
      const query = workspaceQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getMinistryPackage(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.code,
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstWorkspaceRoutes;
