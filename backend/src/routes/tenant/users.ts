import type { FastifyPluginAsync } from 'fastify';
import {
  createTenantUser,
  listTenantUsers,
  setTenantUserPassword,
} from '../../modules/tenant/users/service.js';
import {
  createTenantUserSchema,
  tenantUserParamsSchema,
  tenantUserPasswordSchema,
} from '../../modules/tenant/users/schemas.js';
import { tenantCompanyAdminGuard, tenantContext, tenantDbGuard } from './guards.js';

const tenantUserRoutes: FastifyPluginAsync = async (app) => {
  app.get('/users', tenantDbGuard('membership.read'), async (request, reply) => {
    const context = tenantContext(request);
    const result = await listTenantUsers(app.db, {
      tenantId: context.tenantId,
      userId: context.userId,
      requestId: context.requestId,
    });
    return reply.send(result);
  });

  app.post('/users', tenantCompanyAdminGuard('membership.invite'), async (request, reply) => {
    const input = createTenantUserSchema.parse(request.body);
    const context = tenantContext(request);
    const result = await createTenantUser(
      app.db,
      {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      },
      input,
    );
    return reply
      .status(201)
      .header('Cache-Control', 'no-store')
      .send(result);
  });

  app.post(
    '/users/:id/password',
    tenantDbGuard('membership.update'),
    async (request, reply) => {
      const params = tenantUserParamsSchema.parse(request.params);
      const body = tenantUserPasswordSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await setTenantUserPassword(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        body,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default tenantUserRoutes;
