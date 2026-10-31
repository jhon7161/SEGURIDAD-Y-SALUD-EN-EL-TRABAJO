import type { FastifyPluginAsync } from 'fastify';
import {
  createMyStabilityCase,
  createStabilityCase,
  deleteStabilityCase,
  listMyStabilityCases,
  listStabilityCases,
  listStabilityTypes,
  updateMyStabilityCase,
  updateStabilityCase,
} from '../../modules/tenant/employees/stability-service.js';
import {
  createStabilityCaseSchema,
  listStabilityCasesQuerySchema,
  stabilityCaseParamsSchema,
  updateMyStabilityCaseSchema,
  updateStabilityCaseSchema,
} from '../../modules/tenant/employees/stability-schemas.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantSessionGuard,
} from './guards.js';

const stabilityRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/stability-types',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await listStabilityTypes(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/stability-cases',
    tenantDbAnyGuard(['employee.read', 'sst.manage']),
    async (request, reply) => {
      const query = listStabilityCasesQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listStabilityCases(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        {
          status: query.status,
          caseType: query.case_type,
          employeeId: query.employee_id,
          siteId: query.site_id,
          search: query.search,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/stability-cases',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const input = createStabilityCaseSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createStabilityCase(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/stability-cases/mine',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await listMyStabilityCases(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/stability-cases/mine',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = createStabilityCaseSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createMyStabilityCase(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/stability-cases/mine/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = stabilityCaseParamsSchema.parse(request.params);
      const input = updateMyStabilityCaseSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateMyStabilityCase(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.patch(
    '/stability-cases/:id',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const params = stabilityCaseParamsSchema.parse(request.params);
      const input = updateStabilityCaseSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateStabilityCase(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/stability-cases/:id',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const params = stabilityCaseParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const result = await deleteStabilityCase(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default stabilityRoutes;
