import type { FastifyPluginAsync } from 'fastify';
import {
  acknowledgePolicy,
  getPolicyState,
  listPolicyAcknowledgements,
  publishPolicy,
} from '../../modules/tenant/sst/policy-service.js';
import {
  acknowledgePolicySchema,
  policyQuerySchema,
} from '../../modules/tenant/sst/policy-schemas.js';
import { saveStandardRecordSchema } from '../../modules/tenant/sst/workspace-schemas.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const sstPolicyRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/policies/current',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = policyQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getPolicyState(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.standard_code,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/policies/publish',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = policyQuerySchema.parse(request.query);
      const input = saveStandardRecordSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await publishPolicy(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
        query.standard_code,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/policies/acknowledge',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = acknowledgePolicySchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await acknowledgePolicy(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input.standard_code,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/sst/policies/acknowledgements',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = policyQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listPolicyAcknowledgements(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.standard_code,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstPolicyRoutes;
