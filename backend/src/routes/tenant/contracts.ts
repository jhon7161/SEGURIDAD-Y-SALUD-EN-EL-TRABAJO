import type { FastifyPluginAsync } from 'fastify';
import {
  createContractType,
  createLegalContract,
  exhaustContract,
  finalizeLegalContract,
  listContractTypes,
  listLegalContracts,
  reopenContract,
  updateContractType,
  updateLegalContract,
} from '../../modules/tenant/contracts/service.js';
import {
  contractTypeSchema,
  createLegalContractSchema,
  finalizeLegalContractSchema,
  legalContractParamsSchema,
  legalContractsQuerySchema,
  updateContractTypeSchema,
  updateLegalContractSchema,
} from '../../modules/tenant/contracts/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const tenantContractRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/legal/contract-types',
    tenantDbGuard('contract.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listContractTypes(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/legal/contract-types',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const input = contractTypeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createContractType(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/legal/contract-types/:id',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const params = legalContractParamsSchema.parse(request.params);
      const input = updateContractTypeSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateContractType(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/legal/contracts',
    tenantDbGuard('contract.read'),
    async (request, reply) => {
      const query = legalContractsQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listLegalContracts(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        {
          search: query.search,
          expiry_state: query.expiry_state,
          contract_type_code: query.contract_type_code,
          employee_id: query.employee_id,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/legal/contracts',
    tenantDbGuard('contract.create'),
    async (request, reply) => {
      const input = createLegalContractSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createLegalContract(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/legal/contracts/:id',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const params = legalContractParamsSchema.parse(request.params);
      const input = updateLegalContractSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateLegalContract(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/legal/contracts/:id/finalize',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const params = legalContractParamsSchema.parse(request.params);
      const input = finalizeLegalContractSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await finalizeLegalContract(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/legal/contracts/:id/exhaust',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const params = legalContractParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await exhaustContract(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/legal/contracts/:id/reopen',
    tenantDbGuard('contract.update'),
    async (request, reply) => {
      const params = legalContractParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await reopenContract(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default tenantContractRoutes;
