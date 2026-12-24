import type { FastifyPluginAsync } from 'fastify';
import {
  createEmergencyBrigade,
  createEmergencyContact,
  createEmergencyDrill,
  createEmergencyEvidence,
  createEmergencyMember,
  createEmergencyPlan,
  deleteEmergencyBrigade,
  deleteEmergencyContact,
  deleteEmergencyDrill,
  deleteEmergencyEvidence,
  deleteEmergencyMember,
  deleteEmergencyPlan,
  getEmergencyOverview,
  listEmergencyContacts,
  updateEmergencyBrigade,
  updateEmergencyContact,
  updateEmergencyDrill,
  updateEmergencyMember,
  updateEmergencyPlan,
} from '../../modules/tenant/emergency/service.js';
import {
  emergencyBrigadeMemberSchema,
  emergencyBrigadeSchema,
  emergencyContactSchema,
  emergencyDrillSchema,
  emergencyEvidenceSchema,
  emergencyOverviewQuerySchema,
  emergencyParamsSchema,
  emergencyPlanSchema,
  updateEmergencyBrigadeMemberSchema,
  updateEmergencyBrigadeSchema,
  updateEmergencyContactSchema,
  updateEmergencyDrillSchema,
  updateEmergencyPlanSchema,
} from '../../modules/tenant/emergency/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const tenantEmergencyRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/emergency',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = emergencyOverviewQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getEmergencyOverview(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.site_id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/plans',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = emergencyPlanSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyPlan(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/emergency/plans/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const input = updateEmergencyPlanSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEmergencyPlan(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/emergency/plans/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEmergencyPlan(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/brigades',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = emergencyBrigadeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyBrigade(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/emergency/brigades/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const input = updateEmergencyBrigadeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEmergencyBrigade(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/emergency/brigades/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEmergencyBrigade(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/brigades/:id/members',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const input = emergencyBrigadeMemberSchema
        .omit({ brigade_id: true })
        .parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyMember(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        { ...input, brigade_id: params.id },
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/emergency/brigades/:id/members/:memberId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = request.params as { id: string; memberId: string };
      emergencyParamsSchema.parse({ id: params.id });
      emergencyParamsSchema.parse({ id: params.memberId });
      const input = updateEmergencyBrigadeMemberSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEmergencyMember(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.memberId,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/emergency/brigades/:id/members/:memberId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = request.params as { id: string; memberId: string };
      emergencyParamsSchema.parse({ id: params.id });
      emergencyParamsSchema.parse({ id: params.memberId });
      const ctx = tenantContext(request);
      const result = await deleteEmergencyMember(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.memberId,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/drills',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = emergencyDrillSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyDrill(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/emergency/drills/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const input = updateEmergencyDrillSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEmergencyDrill(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/emergency/drills/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEmergencyDrill(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/evidence',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = emergencyEvidenceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyEvidence(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.delete(
    '/sst/emergency/evidence/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEmergencyEvidence(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/emergency/contacts',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listEmergencyContacts(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/sst/emergency/contacts',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = emergencyContactSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createEmergencyContact(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/emergency/contacts/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const input = updateEmergencyContactSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateEmergencyContact(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/emergency/contacts/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = emergencyParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteEmergencyContact(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default tenantEmergencyRoutes;
