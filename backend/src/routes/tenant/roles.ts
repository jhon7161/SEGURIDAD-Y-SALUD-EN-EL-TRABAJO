import type { FastifyPluginAsync } from 'fastify';
import {
  createRole,
  deleteRole,
  getPermissionsCatalog,
  listRoles,
  updateRole,
} from '../../modules/tenant/roles/service.js';
import {
  createRoleSchema,
  roleParamsSchema,
  updateRoleSchema,
} from '../../modules/tenant/roles/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const tenantRoleRoutes: FastifyPluginAsync = async (app) => {
  app.get('/roles', tenantDbGuard('role.read'), async (request, reply) => {
    const context = tenantContext(request);
    const result = await listRoles(app.db, {
      tenantId: context.tenantId,
      userId: context.userId,
      requestId: context.requestId,
      tenantWide: context.tenantWide,
    });
    return reply.send(result);
  });

  app.get(
    '/roles/permissions',
    tenantDbGuard('role.read'),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await getPermissionsCatalog(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        tenantWide: context.tenantWide,
      });
      return reply.send(result);
    },
  );

  app.post('/roles', tenantDbGuard('role.create'), async (request, reply) => {
    const context = tenantContext(request);
    const input = createRoleSchema.parse(request.body);
    const result = await createRole(app.db, input, {
      tenantId: context.tenantId,
      userId: context.userId,
      requestId: context.requestId,
      tenantWide: context.tenantWide,
    });
    return reply.status(201).send(result);
  });

  app.patch(
    '/roles/:id',
    tenantDbGuard('role.update'),
    async (request, reply) => {
      const params = roleParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const input = updateRoleSchema.parse(request.body);
      const result = await updateRole(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        tenantWide: context.tenantWide,
      });
      return reply.send(result);
    },
  );

  app.delete(
    '/roles/:id',
    tenantDbGuard('role.delete'),
    async (request, reply) => {
      const params = roleParamsSchema.parse(request.params);
      const context = tenantContext(request);
      await deleteRole(app.db, params.id, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        tenantWide: context.tenantWide,
      });
      return reply.status(204).send();
    },
  );
};

export default tenantRoleRoutes;
