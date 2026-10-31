import type { FastifyPluginAsync } from 'fastify';
import {
  createExam,
  createRecommendation,
  listExams,
  listRecommendations,
  updateExam,
  updateRecommendation,
} from '../../modules/tenant/emo/service.js';
import {
  createExamSchema,
  emoListQuerySchema,
  emoParamsSchema,
  recommendationListQuerySchema,
  recommendationParamsSchema,
  recommendationSchema,
  updateExamSchema,
  updateRecommendationSchema,
} from '../../modules/tenant/emo/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const emoRoutes: FastifyPluginAsync = async (app) => {
  app.get('/sst/occupational-exams', tenantDbGuard('sst.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = emoListQuerySchema.parse(request.query);
    const result = await listExams(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      {
        employeeId: query.employee_id,
        status: query.status,
        employeeSearch: query.employee_search,
        examType: query.exam_type,
        concept: query.concept,
        pending: query.pending === 'true',
        withRestrictions: query.with_restrictions === 'true',
      },
    );
    return reply.send(result);
  });

  app.post('/sst/occupational-exams', tenantDbGuard('sst.manage'), async (request, reply) => {
    const input = createExamSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await createExam(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });

  app.patch('/sst/occupational-exams/:id', tenantDbGuard('sst.manage'), async (request, reply) => {
    const params = emoParamsSchema.parse(request.params);
    const input = updateExamSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await updateExam(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });

  app.get('/sst/occupational-recommendations', tenantDbGuard('sst.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const query = recommendationListQuerySchema.parse(request.query);
    const result = await listRecommendations(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      {
        employeeId: query.employee_id,
        examId: query.exam_id,
        kind: query.kind,
        status: query.status,
      },
    );
    return reply.send(result);
  });

  app.post('/sst/occupational-recommendations', tenantDbGuard('sst.manage'), async (request, reply) => {
    const input = recommendationSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await createRecommendation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });

  app.patch('/sst/occupational-recommendations/:id', tenantDbGuard('sst.manage'), async (request, reply) => {
    const params = recommendationParamsSchema.parse(request.params);
    const input = updateRecommendationSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await updateRecommendation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(result);
  });
};

export default emoRoutes;
