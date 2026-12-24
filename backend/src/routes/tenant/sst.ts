import {
  createHazard,
  hazardSchema,
  historySchema,
  readReviews,
  reviewSchema,
  writeReview,
} from '../../modules/tenant/sst/annual-reviews.js';
import { ecosystemYearSchema } from '../../modules/tenant/sst/ecosystem-schemas.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  finalizeSelfAssessment,
  getSelfAssessment,
  recalculateSelfAssessment,
  updateSelfAssessmentItem,
  updateSelfAssessmentPopulation,
} from '../../modules/tenant/sst/service.js';
import { listHighRiskCandidates } from '../../modules/tenant/sst/standards-service.js';
import {
  selfAssessmentItemParamsSchema,
  selfAssessmentQuerySchema,
  selfAssessmentYearSchema,
  updateSelfAssessmentItemSchema,
  updateSelfAssessmentPopulationSchema,
} from '../../modules/tenant/sst/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/annual-reviews',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const { year } = ecosystemYearSchema.parse(request.query);
      return reply
        .header('Cache-Control', 'no-store')
        .send(
          await readReviews(
            app.db,
            tenantContext(request),
            year,
            historySchema.parse(request.query).entry,
          ),
        );
    },
  );
  app.post(
    '/sst/annual-reviews',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      return reply
        .code(201)
        .send(
          await writeReview(
            app.db,
            tenantContext(request),
            reviewSchema.parse(request.body),
          ),
        );
    },
  );
  app.post(
    '/sst/local-hazards',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      return reply
        .code(201)
        .send(
          await createHazard(
            app.db,
            tenantContext(request),
            hazardSchema.parse(request.body),
          ),
        );
    },
  );
  app.get(
    '/sst/self-assessment',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = selfAssessmentQuerySchema.parse(request.query);
      const result = await getSelfAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { year: query.year },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.patch(
    '/sst/self-assessment/items/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = selfAssessmentItemParamsSchema.parse(request.params);
      const input = updateSelfAssessmentItemSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateSelfAssessmentItem(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/sst/self-assessment/population',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = selfAssessmentQuerySchema.parse(request.query);
      const input = updateSelfAssessmentPopulationSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateSelfAssessmentPopulation(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        query.year ?? new Date().getFullYear(),
        input,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/self-assessment/recalculate',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const body = selfAssessmentYearSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await recalculateSelfAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        body.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/self-assessment/finalize',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const body = selfAssessmentYearSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await finalizeSelfAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        body.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/high-risk-candidates',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listHighRiskCandidates(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );
};

export default sstRoutes;
