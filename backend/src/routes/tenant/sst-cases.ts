import type { FastifyPluginAsync } from 'fastify';
import {
  commentCase,
  createCase,
  getCase,
  listCases,
  transferCase,
  updateCase,
} from '../../modules/tenant/sst/case-service.js';
import {
  caseParamsSchema,
  caseQuerySchema,
  commentCaseSchema,
  createCaseSchema,
  transferCaseSchema,
  updateCaseSchema,
} from '../../modules/tenant/sst/case-schemas.js';
import { tenantContext, tenantSessionGuard } from './guards.js';

const sstCaseRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/cases',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = caseQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listCases(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/cases/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = caseParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getCase(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      }, params.id);
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/cases',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = createCaseSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await createCase(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      }, input);
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/cases/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = caseParamsSchema.parse(request.params);
      const input = updateCaseSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await updateCase(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/cases/:id/transfers',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = caseParamsSchema.parse(request.params);
      const input = transferCaseSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await transferCase(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/cases/:id/comments',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = caseParamsSchema.parse(request.params);
      const input = commentCaseSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await commentCase(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );
};

export default sstCaseRoutes;
