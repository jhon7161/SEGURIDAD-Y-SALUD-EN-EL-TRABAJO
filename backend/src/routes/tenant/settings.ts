import type { FastifyPluginAsync } from 'fastify';
import {
  getTenantSettings,
  updateTenantSettings,
} from '../../modules/tenant/settings/service.js';
import { updateTenantSettingsSchema } from '../../modules/tenant/settings/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const tenantSettingsRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/settings',
    tenantDbGuard('settings.read'),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await getTenantSettings(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        canUpdateTenant: context.permissions.includes('tenant.update'),
      });
      return reply.send(result);
    },
  );

  app.patch(
    '/settings',
    tenantDbGuard('settings.update'),
    async (request, reply) => {
      const context = tenantContext(request);
      const input = updateTenantSettingsSchema.parse(request.body);
      const result = await updateTenantSettings(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        canUpdateTenant: context.permissions.includes('tenant.update'),
      });
      return reply.send(result);
    },
  );
};

export default tenantSettingsRoutes;
