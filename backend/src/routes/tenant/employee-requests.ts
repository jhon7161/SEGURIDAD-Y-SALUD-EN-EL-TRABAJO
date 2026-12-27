import type { FastifyPluginAsync } from 'fastify';
import {
  createEmployeeRequest,
  listMyEmployeeRequests,
  listNotifications,
  listReviewInbox,
  markAllNotificationsRead,
  markNotificationRead,
  reviewEmployeeRequest,
} from '../../modules/tenant/employee-requests/service.js';
import {
  createEmployeeRequestSchema,
  employeeRequestParamsSchema,
  listEmployeeRequestsQuerySchema,
  listNotificationsQuerySchema,
  notificationParamsSchema,
  reviewEmployeeRequestSchema,
} from '../../modules/tenant/employee-requests/schemas.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantEmployeeRequestListGuard,
  tenantReviewGuard,
  tenantSessionGuard,
} from './guards.js';

const tenantEmployeeRequestRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/employee-requests/mine',
    tenantDbGuard('employee_request.read'),
    async (request, reply) => {
      const query = listEmployeeRequestsQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listMyEmployeeRequests(app.db, query, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/employee-requests',
    tenantDbGuard('employee_request.create'),
    async (request, reply) => {
      const input = createEmployeeRequestSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createEmployeeRequest(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/employee-requests/inbox',
    tenantEmployeeRequestListGuard(),
    async (request, reply) => {
      const query = listEmployeeRequestsQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listReviewInbox(app.db, query, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/employee-requests/:id/review',
    tenantReviewGuard(),
    async (request, reply) => {
      const params = employeeRequestParamsSchema.parse(request.params);
      const input = reviewEmployeeRequestSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await reviewEmployeeRequest(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.get(
    '/notifications',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = listNotificationsQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listNotifications(app.db, query.limit, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/notifications/read-all',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await markAllNotificationsRead(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/notifications/:id/read',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = notificationParamsSchema.parse(request.params);
      const context = tenantContext(request);
      await markNotificationRead(app.db, params.id, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(204).send();
    },
  );
};

export default tenantEmployeeRequestRoutes;
