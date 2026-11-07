import type { FastifyPluginAsync } from 'fastify';
import {
  createAudit,
  getAuditOverview,
  listAudits,
  updateAudit,
} from '../../modules/tenant/sst/audit-service.js';
import {
  auditParamsSchema,
  auditQuerySchema,
  createAuditSchema,
  updateAuditSchema,
} from '../../modules/tenant/sst/audit-schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstAuditRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/audits/overview',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = auditQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getAuditOverview(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/audits',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = auditQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listAudits(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { year: query.year, standardCode: query.standard_code },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/audits',
    tenantDbGuard('sst.audit'),
    async (request, reply) => {
      const input = createAuditSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createAudit(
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

  app.patch(
    '/sst/audits/:id',
    tenantDbGuard('sst.audit'),
    async (request, reply) => {
      const params = auditParamsSchema.parse(request.params);
      const input = updateAuditSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateAudit(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );
};

export default sstAuditRoutes;
