import type { FastifyPluginAsync } from 'fastify';
import {
  addComplianceComment,
  addComplianceEvidence,
  closeComplianceYear,
  createComplianceInstance,
  createConvivenciaCase,
  createSexualHarassmentReport,
  deleteManualComplianceInstance,
  getComplianceInstance,
  getComplianceSummary,
  getConvivenciaOverview,
  getMyPendingObligations,
  getYearCloseStatus,
  listComplianceInstances,
  syncComplianceAlerts,
  updateComplianceInstance,
  updateConvivenciaCase,
  updateSexualHarassmentReport,
} from '../../modules/tenant/compliance-annual/service.js';
import {
  complianceCommentSchema,
  complianceEvidenceSchema,
  complianceInstanceParamsSchema,
  complianceListQuerySchema,
  complianceYearParamsSchema,
  complianceYearQuerySchema,
  convivenciaCaseCreateSchema,
  convivenciaCaseUpdateSchema,
  convivenciaOverviewQuerySchema,
  createComplianceInstanceSchema,
  sexualHarassmentReportSchema,
  sexualHarassmentReportUpdateSchema,
  updateComplianceInstanceSchema,
  complianceCloseSchema,
} from '../../modules/tenant/compliance-annual/schemas.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

function actorFrom(request: Parameters<typeof tenantContext>[0]) {
  const ctx = tenantContext(request);
  return {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    requestId: ctx.requestId,
    employeeId: ctx.employeeId,
  };
}

const complianceAnnualRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/compliance/summary',
    tenantDbGuard('compliance.read'),
    async (request, reply) => {
      const query = complianceYearQuerySchema.parse(request.query);
      const result = await getComplianceSummary(
        app.db,
        actorFrom(request),
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/compliance/instances',
    tenantDbGuard('compliance.read'),
    async (request, reply) => {
      const query = complianceListQuerySchema.parse(request.query);
      const result = await listComplianceInstances(
        app.db,
        actorFrom(request),
        query,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/compliance/my',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = complianceYearQuerySchema.parse(request.query);
      const result = await getMyPendingObligations(
        app.db,
        actorFrom(request),
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/instances',
    tenantDbGuard('compliance.manage'),
    async (request, reply) => {
      const input = createComplianceInstanceSchema.parse(request.body);
      const result = await createComplianceInstance(
        app.db,
        actorFrom(request),
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/compliance/instances/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const result = await getComplianceInstance(
        app.db,
        actorFrom(request),
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/compliance/instances/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const input = updateComplianceInstanceSchema.parse(request.body);
      const result = await updateComplianceInstance(
        app.db,
        actorFrom(request),
        params.id,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.delete(
    '/compliance/instances/:id',
    tenantDbGuard('compliance.manage'),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const result = await deleteManualComplianceInstance(
        app.db,
        actorFrom(request),
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/instances/:id/evidence',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const input = complianceEvidenceSchema.parse(request.body);
      const result = await addComplianceEvidence(
        app.db,
        actorFrom(request),
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/compliance/instances/:id/comments',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const input = complianceCommentSchema.parse(request.body);
      const result = await addComplianceComment(
        app.db,
        actorFrom(request),
        params.id,
        input.body,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/compliance/year-close',
    tenantDbGuard('compliance.read'),
    async (request, reply) => {
      const query = complianceYearQuerySchema.parse(request.query);
      const result = await getYearCloseStatus(
        app.db,
        actorFrom(request),
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/years/:year/close',
    tenantDbGuard('compliance.close'),
    async (request, reply) => {
      const params = complianceYearParamsSchema.parse(request.params);
      const input = complianceCloseSchema.parse(request.body ?? {});
      const result = await closeComplianceYear(
        app.db,
        actorFrom(request),
        params.year,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/alerts/sync',
    tenantDbGuard('compliance.manage'),
    async (request, reply) => {
      const result = await syncComplianceAlerts(app.db, actorFrom(request));
      return reply.send(result);
    },
  );

  app.get(
    '/compliance/convivencia/overview',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = convivenciaOverviewQuerySchema.parse(request.query);
      const result = await getConvivenciaOverview(
        app.db,
        actorFrom(request),
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/convivencia/cases',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = convivenciaCaseCreateSchema.parse(request.body);
      const result = await createConvivenciaCase(
        app.db,
        actorFrom(request),
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/compliance/convivencia/cases/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const input = convivenciaCaseUpdateSchema.parse(request.body);
      const result = await updateConvivenciaCase(
        app.db,
        actorFrom(request),
        params.id,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/compliance/convivencia/sexual-harassment-report',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = sexualHarassmentReportSchema.parse(request.body);
      const result = await createSexualHarassmentReport(
        app.db,
        actorFrom(request),
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/compliance/convivencia/sexual-harassment-reports/:id',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceInstanceParamsSchema.parse(request.params);
      const input = sexualHarassmentReportUpdateSchema.parse(request.body);
      const result = await updateSexualHarassmentReport(
        app.db,
        actorFrom(request),
        params.id,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default complianceAnnualRoutes;
