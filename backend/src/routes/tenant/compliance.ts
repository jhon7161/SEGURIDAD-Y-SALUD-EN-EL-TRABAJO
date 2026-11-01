import type { FastifyPluginAsync } from 'fastify';
import {
  createCompliance,
  listCompliance,
  unlockCompliance,
  uploadOwnCompliance,
  updateCompliance,
} from '../../modules/tenant/compliance/service.js';
import {
  complianceListQuerySchema,
  complianceParamsSchema,
  createComplianceSchema,
  selfComplianceUploadSchema,
  unlockComplianceSchema,
  updateComplianceSchema,
} from '../../modules/tenant/compliance/schemas.js';
import {
  acceptPayrollSettlement,
  assignShift,
  assignShiftGroup,
  autoAssignShiftGroups,
  createShiftTemplate,
  fillAdministrativeMonth,
  fillAreaShiftSequences,
  fillShiftSequence,
  getEmployeeSettlement,
  getShiftGrid,
  getShiftSettings,
  listShiftBoard,
  listShiftGroups,
  listShiftTemplates,
  publishShiftBoard,
  updateShiftGroup,
  updateShiftSettings,
} from '../../modules/tenant/shifts/service.js';
import {
  administrativeFillSchema,
  employeeSettlementQuerySchema,
  payrollAcceptanceSchema,
  shiftAreaSequenceFillSchema,
  shiftAssignmentSchema,
  shiftGridQuerySchema,
  shiftGroupAssignSchema,
  shiftGroupAutoAssignSchema,
  shiftGroupParamsSchema,
  shiftGroupUpdateSchema,
  shiftPublicationSchema,
  shiftSequenceFillSchema,
  shiftSettingsSchema,
  shiftTemplateSchema,
  shiftsQuerySchema,
} from '../../modules/tenant/shifts/schemas.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const complianceRoutes: FastifyPluginAsync = async (app) => {
  app.get('/compliance', tenantSessionGuard(), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = complianceListQuerySchema.parse(request.query);
    const result = await listCompliance(
      app.db,
      {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      },
      { employeeId: query.employee_id, status: query.status },
    );
    return reply.send(result);
  });

  app.post('/compliance', tenantDbGuard('document.create'), async (request, reply) => {
    const input = createComplianceSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await createCompliance(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });

  app.patch('/compliance/:id', tenantDbGuard('document.create'), async (request, reply) => {
    const params = complianceParamsSchema.parse(request.params);
    const input = updateComplianceSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await updateCompliance(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });

  app.post(
    '/compliance/:id/self-upload',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = complianceParamsSchema.parse(request.params);
      const input = selfComplianceUploadSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await uploadOwnCompliance(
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

  app.post('/compliance/:id/unlock', tenantDbGuard('document.create'), async (request, reply) => {
    const params = complianceParamsSchema.parse(request.params);
    const input = unlockComplianceSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await unlockCompliance(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });

  app.get('/nm/shift-settings', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const ctx = tenantContext(request);
    const result = await getShiftSettings(app.db, {
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      requestId: ctx.requestId,
    });
    return reply.send(result);
  });

  app.put('/nm/shift-settings', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftSettingsSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await updateShiftSettings(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.send(result);
  });

  app.get('/nm/shift-templates', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const ctx = tenantContext(request);
    const result = await listShiftTemplates(app.db, {
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      requestId: ctx.requestId,
    });
    return reply.send(result);
  });

  app.post('/nm/shift-templates', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftTemplateSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await createShiftTemplate(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });

  app.get('/nm/shift-groups', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const ctx = tenantContext(request);
    const result = await listShiftGroups(app.db, {
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      requestId: ctx.requestId,
    });
    return reply.send(result);
  });

  app.post('/nm/shift-groups/auto-assign', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftGroupAutoAssignSchema.parse(request.body ?? {});
    const ctx = tenantContext(request);
    const result = await autoAssignShiftGroups(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input.area_id,
    );
    return reply.send(result);
  });

  app.post('/nm/shift-groups/assign', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftGroupAssignSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await assignShiftGroup(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.send(result);
  });

  app.patch(
    '/nm/shift-groups/:id',
    tenantDbGuard('nm.shift.manage'),
    async (request, reply) => {
      const params = shiftGroupParamsSchema.parse(request.params);
      const input = shiftGroupUpdateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateShiftGroup(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/nm/shifts/settlement',
    tenantDbAnyGuard(['nm.shift.manage', 'nm.payroll.manage']),
    async (request, reply) => {
      const query = employeeSettlementQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getEmployeeSettlement(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.employee_id,
        query.month,
        query.area_id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/shifts/settlement/accept',
    tenantDbGuard('nm.payroll.manage'),
    async (request, reply) => {
      const input = payrollAcceptanceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await acceptPayrollSettlement(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get('/nm/shifts/grid', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const query = shiftGridQuerySchema.parse(request.query);
    const ctx = tenantContext(request);
    const result = await getShiftGrid(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      query.month,
      query.area_id,
    );
    return reply.send(result);
  });

  app.post('/nm/shifts/admin-fill', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = administrativeFillSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await fillAdministrativeMonth(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.send(result);
  });

  app.post('/nm/shifts/fill', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftSequenceFillSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await fillShiftSequence(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.send(result);
  });

  app.post(
    '/nm/shifts/fill-area',
    tenantDbGuard('nm.shift.manage'),
    async (request, reply) => {
      const input = shiftAreaSequenceFillSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await fillAreaShiftSequences(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/nm/shifts/publish',
    tenantDbGuard('nm.shift.manage'),
    async (request, reply) => {
      const input = shiftPublicationSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await publishShiftBoard(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get('/nm/shifts', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = shiftsQuerySchema.parse(request.query);
    const result = await listShiftBoard(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      query.date,
      query.area_id,
    );
    return reply.send(result);
  });

  app.post('/nm/shifts', tenantDbGuard('nm.shift.manage'), async (request, reply) => {
    const input = shiftAssignmentSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await assignShift(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });
};

export default complianceRoutes;
