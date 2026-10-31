import type { FastifyPluginAsync } from 'fastify';
import {
  createDownloadUrl,
  createUploadUrl,
} from '../../modules/tenant/storage/service.js';
import {
  createDownloadUrlSchema,
  createUploadUrlSchema,
} from '../../modules/tenant/storage/schemas.js';
import { tenantContext, tenantSessionGuard } from './guards.js';

const tenantStorageRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/storage/upload-url',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = createUploadUrlSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createUploadUrl(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/storage/download-url',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = createDownloadUrlSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createDownloadUrl(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );
};

export default tenantStorageRoutes;
