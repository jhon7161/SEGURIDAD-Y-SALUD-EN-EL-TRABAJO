import { listExitFollowUp, reviewTermination, terminationReviewQuery } from '../../modules/tenant/employees/termination-review.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  createEmployee,
  createEmployeeAccount,
  getEmployeeProfileById,
  getMyEmployeeProfile,
  getMyPhoto,
  listEmployees,
  registerEmployeeDocument,
  registerMyDocument,
  resetEmployeePassword,
  rehireEmployee,
  terminateEmployee,
  updateEmployee,
  updateMyPhoto,
} from '../../modules/tenant/employees/service.js';
import {
  createEmployeeSchema,
  employeeMonthlyHistoryQuerySchema,
  employeeParamsSchema,
  employeePasswordSchema,
  employeePhotoSchema,
  listEmployeesQuerySchema,
  teamEmployeesQuerySchema,
  registerEmployeeDocumentSchema,
  rehireEmployeeSchema,
  terminateEmployeeSchema,
  updateEmployeeSchema,
} from '../../modules/tenant/employees/schemas.js';
import {
  getEmployeeMonthlyHistory,
  listTeamEmployees,
} from '../../modules/tenant/employees/team-history-service.js';
import {
  getMyPayroll,
  getMyShiftBoard,
} from '../../modules/tenant/shifts/service.js';
import {
  myPayrollQuerySchema,
  myShiftBoardQuerySchema,
} from '../../modules/tenant/shifts/schemas.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const tenantEmployeeRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/employees',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const query = listEmployeesQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listEmployees(
        app.db,
        { search: query.search, siteId: query.site_id },
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/employees',
    tenantDbGuard('employee.create'),
    async (request, reply) => {
      const input = createEmployeeSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createEmployee(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  // Rutas del colaborador autenticado. Van antes de /employees/:id para que
  // "me" nunca se interprete como un UUID.
  app.get(
    '/employees/me/profile',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await getMyEmployeeProfile(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/employees/me/documents',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = registerEmployeeDocumentSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await registerMyDocument(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/employees/me/photo',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await getMyPhoto(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/employees/me/photo',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = employeePhotoSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateMyPhoto(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.get(
    '/employees/me/shift-board',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = myShiftBoardQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await getMyShiftBoard(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
          employeeId: context.employeeId,
        },
        query.month,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/me/payroll',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = myPayrollQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await getMyPayroll(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
          employeeId: context.employeeId,
        },
        query.month,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/team',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = teamEmployeesQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listTeamEmployees(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        { search: query.search, areaId: query.area_id },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/:id/monthly-history',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const query = employeeMonthlyHistoryQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await getEmployeeMonthlyHistory(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        query.months.split(','),
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/:id/profile',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const result = await getEmployeeProfileById(app.db, params.id, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/employees/:id/documents',
    tenantDbGuard('document.create'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = registerEmployeeDocumentSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await registerEmployeeDocument(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/employees/:id',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = updateEmployeeSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateEmployee(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.get('/sst/exit-follow-up', tenantDbGuard('sst.manage'), async (request, reply) => {
    const result = await listExitFollowUp(app.db, tenantContext(request));
    return reply.header('Cache-Control', 'no-store').send(result);
  });

  app.get(
    '/employees/:id/termination-review',
    tenantDbGuard('employee.terminate'),
    async (request, reply) => {
      const { id } = employeeParamsSchema.parse(request.params);
      const { date } = terminationReviewQuery.parse(request.query);
      const result = await reviewTermination(app.db, tenantContext(request), id, date);
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/employees/:id/terminate',
    tenantDbGuard('employee.terminate'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = terminateEmployeeSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await terminateEmployee(
        app.db,
        params.id,
        input,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/employees/:id/rehire',
    tenantDbGuard('hiring.manage'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = rehireEmployeeSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await rehireEmployee(
        app.db,
        params.id,
        input,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/employees/:id/create-account',
    tenantDbGuard('membership.create'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const body = employeePasswordSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createEmployeeAccount(
        app.db,
        params.id,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        body,
      );
      return reply
        .status(201)
        .header('Cache-Control', 'no-store')
        .send(result);
    },
  );

  app.post(
    '/employees/:id/reset-password',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const body = employeePasswordSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await resetEmployeePassword(
        app.db,
        params.id,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        body,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default tenantEmployeeRoutes;
