import type { FastifyPluginAsync } from 'fastify';
import {
  getEmployeeOnboarding,
  listOnboarding,
} from '../../modules/tenant/employees/onboarding-service.js';
import { listOnboardingQuerySchema } from '../../modules/tenant/employees/onboarding-schemas.js';
import { employeeParamsSchema } from '../../modules/tenant/employees/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const onboardingRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/onboarding',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const query = listOnboardingQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listOnboarding(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        {
          search: query.search,
          siteId: query.site_id,
          areaId: query.area_id,
          status: query.status,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/onboarding/:id',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const result = await getEmployeeOnboarding(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default onboardingRoutes;
