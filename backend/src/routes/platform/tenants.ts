import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { authenticate, requirePlatformAdmin } from '../../lib/auth.js';
import { AppError } from '../../lib/errors.js';
import {
  createTenant,
  createTenantAdmin,
  createTenantAuditor,
  getLicenseUsage,
  getTenant,
  listTenantAdmins,
  listTenantAuditors,
  listTenantFeatures,
  listTenants,
  setTenantAdminPassword,
  setTenantFeature,
  updateSubscription,
  updateTenant,
  type PlatformActor,
} from '../../modules/platform/tenants/service.js';
import {
  createTenantAdminSchema,
  createTenantSchema,
  listTenantsQuerySchema,
  setAdminPasswordSchema,
  tenantFeatureParamsSchema,
  tenantParamsSchema,
  updateSubscriptionSchema,
  updateTenantFeatureSchema,
  updateTenantSchema,
} from '../../modules/platform/tenants/schemas.js';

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

const tenantRoutes: FastifyPluginAsync = async (app) => {
  app.post('/tenants', platformGuard, async (request, reply) => {
    const input = createTenantSchema.parse(request.body);
    const result = await createTenant(app.db, input, actorFrom(request));
    return reply
      .status(201)
      .header('Cache-Control', 'no-store')
      .send(result);
  });

  app.get('/tenants/:id/admins', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const result = await listTenantAdmins(app.db, params.id, actorFrom(request));
    return reply.header('Cache-Control', 'no-store').send(result);
  });

  // El superadmin crea un administrador adicional con contraseña definida por él.
  app.post('/tenants/:id/admins', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const body = createTenantAdminSchema.parse(request.body);
    const result = await createTenantAdmin(
      app.db,
      params.id,
      actorFrom(request),
      body,
    );
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  // El superadmin cambia la contraseña de un administrador de la empresa.
  app.post(
    '/tenants/:id/admins/password',
    platformGuard,
    async (request, reply) => {
      const params = tenantParamsSchema.parse(request.params);
      const body = setAdminPasswordSchema.parse(request.body ?? {});
      const result = await setTenantAdminPassword(app.db, params.id, actorFrom(request), {
        email: body.email,
        password: body.password,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get('/tenants/:id/auditors', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const result = await listTenantAuditors(app.db, params.id, actorFrom(request));
    return reply.header('Cache-Control', 'no-store').send(result);
  });

  app.post('/tenants/:id/auditors', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const body = createTenantAdminSchema.parse(request.body);
    const result = await createTenantAuditor(
      app.db,
      params.id,
      actorFrom(request),
      body,
    );
    return reply.status(201).header('Cache-Control', 'no-store').send(result);
  });

  app.get('/tenants', platformGuard, async (request, reply) => {
    const query = listTenantsQuerySchema.parse(request.query);
    const result = await listTenants(app.db, query, actorFrom(request));
    return reply.send(result);
  });

  app.get('/tenants/:id', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const result = await getTenant(app.db, params.id, actorFrom(request));
    return reply.send(result);
  });

  app.patch('/tenants/:id', platformGuard, async (request, reply) => {
    const params = tenantParamsSchema.parse(request.params);
    const input = updateTenantSchema.parse(request.body);
    const result = await updateTenant(
      app.db,
      params.id,
      input,
      actorFrom(request),
    );
    return reply.send(result);
  });

  app.patch(
    '/tenants/:id/subscription',
    platformGuard,
    async (request, reply) => {
      const params = tenantParamsSchema.parse(request.params);
      const input = updateSubscriptionSchema.parse(request.body);
      const result = await updateSubscription(
        app.db,
        params.id,
        input,
        actorFrom(request),
      );
      return reply.send(result);
    },
  );

  app.get(
    '/tenants/:id/features',
    platformGuard,
    async (request, reply) => {
      const params = tenantParamsSchema.parse(request.params);
      const result = await listTenantFeatures(
        app.db,
        params.id,
        actorFrom(request),
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/tenants/:id/features/:feature',
    platformGuard,
    async (request, reply) => {
      const params = tenantFeatureParamsSchema.parse(request.params);
      const input = updateTenantFeatureSchema.parse(request.body);
      const result = await setTenantFeature(
        app.db,
        params.id,
        params.feature,
        input.enabled,
        actorFrom(request),
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/tenants/:id/license-usage',
    platformGuard,
    async (request, reply) => {
      const params = tenantParamsSchema.parse(request.params);
      const result = await getLicenseUsage(
        app.db,
        params.id,
        actorFrom(request),
      );
      return reply.send(result);
    },
  );
};

export default tenantRoutes;
