import { personalDeadlines } from '../../modules/tenant/sst/personal-deadlines.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  createManagementRecord,
  deleteManagementRecord,
  listManagementRecords,
  updateManagementRecord,
} from '../../modules/tenant/sst/management-service.js';
import {
  createManagementRecordSchema,
  managementRecordParamsSchema,
  managementRecordQuerySchema,
  updateManagementRecordSchema,
} from '../../modules/tenant/sst/management-schemas.js';
import { tenantContext, tenantDbGuard, tenantDbAnyGuard } from './guards.js';

const sstManagementRoutes: FastifyPluginAsync = async (app) => {
  app.get('/sst/my-deadlines', tenantDbGuard('sst.read'), async (request, reply) => {
    const data = await personalDeadlines(app.db, tenantContext(request));
    return reply.header('Cache-Control', 'no-store').send(data);
  });

  app.get(
    '/sst/management-records',
    tenantDbAnyGuard(['sst.read', 'pesv.manage']),
    async (request, reply) => {
      const query = managementRecordQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listManagementRecords(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        {
          year: query.year,
          recordType: query.record_type,
          status: query.status,
          standardCode: query.standard_code,
          riskAssessmentId: query.risk_assessment_id,
          siteId: query.site_id,
          search: query.search,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/management-records',
    tenantDbAnyGuard(['sst.manage', 'pesv.manage']),
    async (request, reply) => {
      const input = createManagementRecordSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createManagementRecord(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/management-records/:id',
    tenantDbAnyGuard(['sst.manage', 'pesv.manage']),
    async (request, reply) => {
      const params = managementRecordParamsSchema.parse(request.params);
      const input = updateManagementRecordSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateManagementRecord(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/management-records/:id',
    tenantDbAnyGuard(['sst.manage', 'pesv.manage']),
    async (request, reply) => {
      const params = managementRecordParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteManagementRecord(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default sstManagementRoutes;
