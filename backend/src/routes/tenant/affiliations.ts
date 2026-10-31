import type { FastifyPluginAsync } from 'fastify';
import {
  listAffiliations,
  terminateAffiliation,
  updateAffiliation,
} from '../../modules/tenant/affiliations/service.js';
import {
  affiliationListQuerySchema,
  affiliationParamsSchema,
  terminateAffiliationSchema,
  updateAffiliationSchema,
} from '../../modules/tenant/affiliations/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const affiliationRoutes: FastifyPluginAsync = async (app) => {
  app.get('/affiliations', tenantDbGuard('employee.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = affiliationListQuerySchema.parse(request.query);
    const result = await listAffiliations(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      { employeeId: query.employee_id, status: query.status },
    );
    return reply.send(result);
  });

  app.patch('/affiliations/:id', tenantDbGuard('employee.update'), async (request, reply) => {
    const params = affiliationParamsSchema.parse(request.params);
    const input = updateAffiliationSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await updateAffiliation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });

  app.post('/affiliations/:id/terminate', tenantDbGuard('employee.update'), async (request, reply) => {
    const params = affiliationParamsSchema.parse(request.params);
    const input = terminateAffiliationSchema.parse(request.body ?? {});
    const ctx = tenantContext(request);
    const result = await terminateAffiliation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });
};

export default affiliationRoutes;
