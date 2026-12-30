import { reviewInput } from '../../modules/tenant/sst/document-review.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  createResponsibility,
  createStandardEvidence,
  deleteResponsibility,
  deleteStandardEvidence,
  listResponsibilities,
  listMyResponsibilities,
  listStandardEvidence,
  reviewEvidence,
  verifyStoredEvidence,
  replaceCommitteeResponsibilities,
  updateResponsibility,
} from '../../modules/tenant/sst/standards-service.js';
import {
  createResponsibilitySchema,
  createStandardEvidenceSchema,
  replaceCommitteeResponsibilitiesSchema,
  responsibilityParamsSchema,
  responsibilityQuerySchema,
  standardEvidenceParamsSchema,
  standardEvidenceQuerySchema,
  updateResponsibilitySchema,
} from '../../modules/tenant/sst/standards-schemas.js';
import { tenantContext, tenantDbGuard, tenantSessionGuard } from './guards.js';

const sstStandardsRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/responsibilities/mine',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyResponsibilities(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
  app.get(
    '/sst/standard-evidence',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = standardEvidenceQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listStandardEvidence(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.standard_code,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/standard-evidence',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createStandardEvidenceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createStandardEvidence(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      }, input);
      return reply.status(201).send(result);
    },
  );

  app.get('/sst/standard-evidence/:id/storage', tenantDbGuard('sst.read'), async (request, reply) => {
    const { id } = standardEvidenceParamsSchema.parse(request.params);
    const result = await verifyStoredEvidence(app.db, tenantContext(request), id);
    return reply.header('Cache-Control', 'no-store').send(result);
  });

  app.post('/sst/standard-evidence/:id/review', tenantDbGuard('sst.manage'), async (request, reply) => {
    const { id } = standardEvidenceParamsSchema.parse(request.params);
    return reply.send(await reviewEvidence(app.db, tenantContext(request), id, reviewInput.parse(request.body)));
  });
  app.delete(
    '/sst/standard-evidence/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = standardEvidenceParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteStandardEvidence(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/responsibilities',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = responsibilityQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listResponsibilities(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        { standardCode: query.standard_code, audience: query.audience },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/responsibilities',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createResponsibilitySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createResponsibility(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/responsibilities/replace-committees',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = replaceCommitteeResponsibilitiesSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await replaceCommitteeResponsibilities(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        input,
      );
      return reply.send(result);
    },
  );

  app.patch(
    '/sst/responsibilities/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = responsibilityParamsSchema.parse(request.params);
      const input = updateResponsibilitySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateResponsibility(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/responsibilities/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = responsibilityParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteResponsibility(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(result);
    },
  );
};

export default sstStandardsRoutes;
