import type { FastifyPluginAsync } from 'fastify';
import {
  assignAffiliation,
  assignCompanyArlContract,
  listAffiliations,
  listCompanyArlContracts,
  listMyAffiliations,
  terminateAffiliation,
  updateAffiliation,
} from '../../modules/tenant/affiliations/service.js';
import {
  affiliationListQuerySchema,
  affiliationParamsSchema,
  assignAffiliationSchema,
  companyArlContractSchema,
  terminateAffiliationSchema,
  updateAffiliationSchema,
} from '../../modules/tenant/affiliations/schemas.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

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

  app.get(
    '/affiliations/me',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyAffiliations(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.send(result);
    },
  );

  app.get(
    '/affiliations/company-arl',
    tenantDbAnyGuard(['employee.read', 'sst.read', 'sst.manage']),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listCompanyArlContracts(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/affiliations/company-arl',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const input = companyArlContractSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await assignCompanyArlContract(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post('/affiliations', tenantDbGuard('employee.update'), async (request, reply) => {
    const input = assignAffiliationSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await assignAffiliation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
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
