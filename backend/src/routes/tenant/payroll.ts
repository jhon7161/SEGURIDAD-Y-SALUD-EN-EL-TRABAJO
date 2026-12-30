import type { FastifyPluginAsync } from 'fastify';
import {
  addPayrollAdjustment,
  approvePayrollPeriod,
  calculatePayrollPeriod,
  closePayrollPeriod,
  createPayrollConcept,
  createPayrollPeriod,
  getPayrollItem,
  getPayrollPeriod,
  getPayrollSettings,
  listPayrollConcepts,
  listPayrollPeriods,
  payPayrollPeriod,
  reopenPayrollPeriod,
  reviewPayrollPeriod,
  updatePayrollConcept,
  updatePayrollSettings,
} from '../../modules/tenant/payroll/service.js';
import {
  payrollAdjustmentSchema,
  payrollConceptParamsSchema,
  payrollConceptQuerySchema,
  payrollConceptSchema,
  payrollConceptUpdateSchema,
  payrollItemParamsSchema,
  payrollPeriodCreateSchema,
  payrollPeriodParamsSchema,
  payrollPeriodQuerySchema,
  payrollReopenSchema,
  payrollSettingsSchema,
} from '../../modules/tenant/payroll/schemas.js';
import {
  tenantContext,
  tenantDbGuard,
} from './guards.js';
import { colombiaYear } from '../../lib/dates.js';

const payrollRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/nm/payroll/settings',
    tenantDbGuard('nm.payroll.read'),
    async (request, reply) => {
      const query = (request.query ?? {}) as { year?: string };
      const year = Number(query.year ?? colombiaYear());
      const ctx = tenantContext(request);
      const result = await getPayrollSettings(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/nm/payroll/settings',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const input = payrollSettingsSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updatePayrollSettings(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/nm/payroll/concepts',
    tenantDbGuard('nm.payroll.read'),
    async (request, reply) => {
      const query = payrollConceptQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listPayrollConcepts(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/nm/payroll/concepts',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const input = payrollConceptSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createPayrollConcept(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/nm/payroll/concepts/:id',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const params = payrollConceptParamsSchema.parse(request.params);
      const input = payrollConceptUpdateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updatePayrollConcept(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/nm/payroll/periods',
    tenantDbGuard('nm.payroll.read'),
    async (request, reply) => {
      const query = payrollPeriodQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listPayrollPeriods(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/nm/payroll/periods',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const input = payrollPeriodCreateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createPayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/nm/payroll/periods/:id',
    tenantDbGuard('nm.payroll.read'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getPayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/calculate',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await calculatePayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/review',
    tenantDbGuard('nm.payroll.approve'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await reviewPayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/approve',
    tenantDbGuard('nm.payroll.approve'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await approvePayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/pay',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await payPayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/close',
    tenantDbGuard('nm.payroll.close'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await closePayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/reopen',
    tenantDbGuard('nm.payroll.close'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const input = payrollReopenSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await reopenPayrollPeriod(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input.reason,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/payroll/periods/:id/adjustments',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const params = payrollPeriodParamsSchema.parse(request.params);
      const input = payrollAdjustmentSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await addPayrollAdjustment(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/nm/payroll/items/:id',
    tenantDbGuard('nm.payroll.read'),
    async (request, reply) => {
      const params = payrollItemParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getPayrollItem(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default payrollRoutes;
