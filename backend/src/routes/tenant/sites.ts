import type { FastifyPluginAsync } from 'fastify';
import {
  createSite,
  listSites,
  updateSite,
} from '../../modules/tenant/sites/service.js';
import {
  createSiteSchema,
  siteParamsSchema,
  updateSiteSchema,
} from '../../modules/tenant/sites/schemas.js';
import { tenantCompanyAdminGuard, tenantContext, tenantDbGuard } from './guards.js';

const tenantSiteRoutes: FastifyPluginAsync = async (app) => {
  app.get('/sites', tenantDbGuard('site.read'), async (request, reply) => {
    const context = tenantContext(request);
    const result = await listSites(app.db, {
      tenantId: context.tenantId,
      userId: context.userId,
      requestId: context.requestId,
      tenantWide: context.tenantWide,
    });
    return reply.send(result);
  });

  app.post('/sites', tenantCompanyAdminGuard('site.create'), async (request, reply) => {
    const context = tenantContext(request);
    const input = createSiteSchema.parse(request.body);
    const result = await createSite(app.db, input, {
      tenantId: context.tenantId,
      userId: context.userId,
      requestId: context.requestId,
      tenantWide: context.tenantWide,
    });
    return reply.status(201).send(result);
  });

  app.patch(
    '/sites/:id',
    tenantDbGuard('site.update'),
    async (request, reply) => {
      const params = siteParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const input = updateSiteSchema.parse(request.body);
      const result = await updateSite(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
        tenantWide: context.tenantWide,
      });
      return reply.send(result);
    },
  );
};

export default tenantSiteRoutes;
