import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { authenticate, requirePlatformAdmin } from '../../lib/auth.js';
import { AppError } from '../../lib/errors.js';
import { listPlans } from '../../modules/platform/plans/service.js';
import type { PlatformActor } from '../../modules/platform/tenants/service.js';

const platformGuard = {
  preHandler: [authenticate, requirePlatformAdmin],
};

function actorFrom(request: FastifyRequest): PlatformActor {
  if (!request.auth) {
    throw new AppError('unauthorized', 'No autenticado', 401);
  }
  return {
    userId: request.auth.userId,
    requestId: request.id,
  };
}

const planRoutes: FastifyPluginAsync = async (app) => {
  app.get('/plans', platformGuard, async (request, reply) => {
    const result = await listPlans(app.db, actorFrom(request));
    return reply.send(result);
  });
};

export default planRoutes;
