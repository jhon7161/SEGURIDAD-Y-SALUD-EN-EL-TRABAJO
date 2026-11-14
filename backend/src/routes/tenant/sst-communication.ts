import type { FastifyPluginAsync } from 'fastify';
import {
  createCommunicationChannel,
  createCommunicationReport,
  deleteCommunicationChannel,
  listCommunicationChannels,
  listCommunicationReports,
  listMyCommunicationReports,
  updateCommunicationChannel,
  updateCommunicationReport,
} from '../../modules/tenant/sst/communication-service.js';
import {
  communicationChannelSchema,
  communicationParamsSchema,
  communicationReportQuerySchema,
  communicationReportSchema,
  updateCommunicationChannelSchema,
  updateCommunicationReportSchema,
} from '../../modules/tenant/sst/communication-schemas.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const sstCommunicationRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/communication/channels',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listCommunicationChannels(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/communication/channels',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = communicationChannelSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createCommunicationChannel(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/communication/channels/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = communicationParamsSchema.parse(request.params);
      const input = updateCommunicationChannelSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateCommunicationChannel(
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

  app.delete(
    '/sst/communication/channels/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = communicationParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteCommunicationChannel(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/communication/my-reports',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyCommunicationReports(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/communication/reports',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = communicationReportSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createCommunicationReport(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/sst/communication/reports',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = communicationReportQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listCommunicationReports(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query.status,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/sst/communication/reports/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = communicationParamsSchema.parse(request.params);
      const input = updateCommunicationReportSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateCommunicationReport(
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
};

export default sstCommunicationRoutes;
