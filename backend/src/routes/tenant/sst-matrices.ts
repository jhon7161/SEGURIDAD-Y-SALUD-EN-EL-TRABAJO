import type { FastifyPluginAsync } from 'fastify';
import {
  createCustomMatrix,
  deleteCustomMatrix,
  getCustomMatrix,
  listCustomMatrices,
  listMatrixSources,
  previewMatrixSource,
  updateCustomMatrix,
} from '../../modules/tenant/sst/matrix-service.js';
import {
  createMatrixSchema,
  matrixParamsSchema,
  matrixSourcesQuerySchema,
  previewMatrixSchema,
  updateMatrixSchema,
} from '../../modules/tenant/sst/matrix-schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstMatrixRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/matrices',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listCustomMatrices(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/matrices/sources',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = matrixSourcesQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listMatrixSources(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/matrices/preview',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const input = previewMatrixSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await previewMatrixSource(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/matrices',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createMatrixSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createCustomMatrix(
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

  app.get(
    '/sst/matrices/:id',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = matrixParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getCustomMatrix(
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

  app.patch(
    '/sst/matrices/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = matrixParamsSchema.parse(request.params);
      const input = updateMatrixSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateCustomMatrix(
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
    '/sst/matrices/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = matrixParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteCustomMatrix(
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

export default sstMatrixRoutes;
