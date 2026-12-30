import type { FastifyPluginAsync } from 'fastify';
import {
  acceptEppDelivery,
  adjustEppInventory,
  createEppCatalogItem,
  createEppDelivery,
  createEppInspection,
  createPurchaseRequest,
  createSpecialItem,
  getEppDeliveryContext,
  getEppReceipt,
  getSpecialItemHistory,
  identifyBiometric,
  listMyEppDeliveries,
  listEppDeliveries,
  listEppOverview,
  searchEppWorkers,
  setEppCatalogReturnable,
  updatePurchaseStatus,
  updateSpecialItem,
  upsertEppBudget,
  upsertEppMatrix,
  verifyEppWorkerAcceptance,
} from '../../modules/tenant/epp/service.js';
import {
  biometricIdentifySchema,
  budgetSchema,
  deliveryQuerySchema,
  deliverySchema,
  employeeParamsSchema,
  eppCatalogReturnableSchema,
  eppCatalogSchema,
  eppClearanceSchema,
  eppMatrixSchema,
  eppOverviewQuerySchema,
  eppParamsSchema,
  eppReturnSchema,
  eppWorkerSearchSchema,
  inspectionSchema,
  inventoryAdjustSchema,
  purchaseRequestSchema,
  purchaseStatusUpdateSchema,
  specialItemSchema,
  specialItemUpdateSchema,
  workerAcceptanceVerifySchema,
} from '../../modules/tenant/epp/schemas.js';
import {
  getEppReturnContext,
  issueSstClearance,
  registerEppReturn,
} from '../../modules/tenant/epp/returns-service.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const eppRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/epp/overview',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = eppOverviewQuerySchema.parse(request.query ?? {});
      const result = await listEppOverview(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query.site_id,
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/catalog',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = eppCatalogSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEppCatalogItem(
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
    '/sst/epp/catalog/:id/returnable',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const input = eppCatalogReturnableSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await setEppCatalogReturnable(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input.is_returnable,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/matrix',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = eppMatrixSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await upsertEppMatrix(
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

  app.post(
    '/sst/epp/inventory/adjust',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = inventoryAdjustSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await adjustEppInventory(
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

  app.post(
    '/sst/epp/special-items',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = specialItemSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createSpecialItem(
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
    '/sst/epp/special-items/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const input = specialItemUpdateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateSpecialItem(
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

  app.get(
    '/sst/epp/special-items/:id/history',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getSpecialItemHistory(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/special-items/:id/inspections',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const input = inspectionSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEppInspection(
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
    '/sst/epp/purchase-requests',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = purchaseRequestSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createPurchaseRequest(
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
    '/sst/epp/purchase-requests/:id/status',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const input = purchaseStatusUpdateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updatePurchaseStatus(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input.status,
        input.site_id,
        input.notes,
      );
      return reply.send(result);
    },
  );

  app.put(
    '/sst/epp/budget',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = budgetSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await upsertEppBudget(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input.year,
        input.projected_amount,
        input.notes,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/epp/worker-search',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = eppWorkerSearchSchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await searchEppWorkers(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query.search ?? '',
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/epp/delivery-context/:employeeId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getEppDeliveryContext(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.employeeId,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/biometric/identify',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = biometricIdentifySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await identifyBiometric(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/worker-acceptance/verify',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = workerAcceptanceVerifySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await verifyEppWorkerAcceptance(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/deliveries',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = deliverySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEppDelivery(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/epp/returns/context/:employeeId',
    tenantDbAnyGuard(['employee.read', 'sst.read', 'sst.manage']),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getEppReturnContext(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.employeeId,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/returns/clearance/:employeeId',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = eppClearanceSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await issueSstClearance(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.employeeId,
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/returns',
    tenantDbAnyGuard(['employee.update', 'sst.manage']),
    async (request, reply) => {
      const input = eppReturnSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await registerEppReturn(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/epp/my-deliveries',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyEppDeliveries(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/epp/deliveries/:id/accept',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await acceptEppDelivery(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/epp/deliveries',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = deliveryQuerySchema.parse(request.query);
      const result = await listEppDeliveries(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        {
          employeeId: query.employee_id,
          siteId: query.site_id,
          year: query.year,
          month: query.month,
          areaId: query.area_id,
          positionId: query.position_id,
          search: query.search,
          page: query.page,
          pageSize: query.page_size,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/epp/deliveries/:id/receipt',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = eppParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await getEppReceipt(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default eppRoutes;
