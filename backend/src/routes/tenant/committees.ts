import type { FastifyPluginAsync } from 'fastify';
import {
  addCandidate,
  castVote,
  closeVoting,
  conformCommittee,
  createCommittee,
  listCommittees,
  notifyCommittee,
  openNominations,
  openVoting,
  updateCandidateStatus,
  uploadAct,
} from '../../modules/tenant/committees/service.js';
import {
  candidateStatusSchema,
  committeeCandidateParamsSchema,
  committeeParamsSchema,
  committeesQuerySchema,
  conformCommitteeSchema,
  createCandidateSchema,
  createCommitteeSchema,
  notifyCommitteeSchema,
  uploadActSchema,
  voteSchema,
} from '../../modules/tenant/committees/schemas.js';
import { tenantContext, tenantDbGuard, tenantSessionGuard } from './guards.js';

const committeeRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/committees',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = committeesQuerySchema.parse(request.query);
      const result = await listCommittees(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        { year: query.year },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/committees',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createCommitteeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createCommittee(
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
    '/committees/:id/open-nominations',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await openNominations(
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
    '/committees/:id/candidates',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const input = createCandidateSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await addCandidate(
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
      return reply.status(201).header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/committees/:id/candidates/:candidateId',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeCandidateParamsSchema.parse(request.params);
      const input = candidateStatusSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateCandidateStatus(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        params.candidateId,
        input.status,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/committees/:id/open-voting',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await openVoting(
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
    '/committees/:id/vote',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const input = voteSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await castVote(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input.candidate_id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/committees/:id/close-voting',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await closeVoting(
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
    '/committees/:id/conform',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const input = conformCommitteeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await conformCommittee(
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
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/committees/:id/act',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const input = uploadActSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await uploadAct(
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
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/committees/:id/notify',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = committeeParamsSchema.parse(request.params);
      const input = notifyCommitteeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await notifyCommittee(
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
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default committeeRoutes;
