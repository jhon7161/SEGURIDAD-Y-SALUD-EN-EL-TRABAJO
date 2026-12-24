import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { authenticate, requirePlatformAdmin } from '../../lib/auth.js';
import { AppError } from '../../lib/errors.js';
import {
  createComplianceTemplate,
  listComplianceTemplates,
  updateComplianceTemplate,
} from '../../modules/platform/compliance/service.js';
import {
  complianceTemplateParamsSchema,
  complianceTemplateSchema,
  complianceTemplateUpdateSchema,
} from '../../modules/tenant/compliance-annual/schemas.js';
import type { PlatformActor } from '../../modules/platform/compliance/service.js';

const platformGuard = {
  preHandler: [authenticate, requirePlatformAdmin],
};

function actorFrom(request: FastifyRequest): PlatformActor {
  if (!request.auth) {
    throw new AppError('unauthorized', 'No autenticado', 401);
  }
  return { userId: request.auth.userId, requestId: request.id };
}

const platformComplianceRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/compliance/templates',
    platformGuard,
    async (request, reply) => {
      const result = await listComplianceTemplates(app.db, actorFrom(request));
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/templates',
    platformGuard,
    async (request, reply) => {
      const input = complianceTemplateSchema.parse(request.body);
      const result = await createComplianceTemplate(
        app.db,
        actorFrom(request),
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/compliance/templates/:id',
    platformGuard,
    async (request, reply) => {
      const params = complianceTemplateParamsSchema.parse(request.params);
      const input = complianceTemplateUpdateSchema.parse(request.body);
      const result = await updateComplianceTemplate(
        app.db,
        actorFrom(request),
        params.id,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default platformComplianceRoutes;
