import type { FastifyPluginAsync } from 'fastify';
import {
  createExam,
  createRecommendation,
  listExams,
  listMedicalAccessLog,
  listRecommendations,
  notifyUpcomingExams,
  searchEmoPeople,
  updateExam,
  updateRecommendation,
} from '../../modules/tenant/emo/service.js';
import {
  getWorkerOccupationalHealth,
  workerHealthParamsSchema,
  workerHealthQuerySchema,
} from '../../modules/tenant/emo/worker-health.js';
import {
  createExamSchema,
  emoListQuerySchema,
  emoParamsSchema,
  emoPeopleQuerySchema,
  medicalAccessLogQuerySchema,
  notifyUpcomingExamsQuerySchema,
  recommendationListQuerySchema,
  recommendationParamsSchema,
  recommendationSchema,
  updateExamSchema,
  updateRecommendationSchema,
} from '../../modules/tenant/emo/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const emoRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/workers/:employeeId/occupational-health',
    tenantDbGuard('sst.medical.read'),
    async (request, reply) => {
      const params = workerHealthParamsSchema.parse(request.params);
      const query = workerHealthQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getWorkerOccupationalHealth(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.employeeId,
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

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
        withRecommendations: query.with_recommendations === 'true',
        trackAccess: query.track_access === 'true',
      },
    );
    return reply.send(result);
  });

  app.get(
    '/sst/occupational-exams/people',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = emoPeopleQuerySchema.parse(request.query);
      const result = await searchEmoPeople(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.search,
        query.limit,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/medical-access-log',
    tenantDbGuard('sst.medical.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = medicalAccessLogQuerySchema.parse(request.query);
      const result = await listMedicalAccessLog(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.limit,
      );
      return reply.send(result);
    },
  );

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

  app.post(
    '/sst/occupational-exams/notify-upcoming',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = notifyUpcomingExamsQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await notifyUpcomingExams(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        query.days,
      );
      return reply.send(result);
    },
  );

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
        trackAccess: query.track_access === 'true',
      },
    );
    return reply.send(result);
  });

  app.post('/sst/occupational-recommendations', tenantDbGuard('sst.medical.read'), async (request, reply) => {
    const input = recommendationSchema.parse(request.body);
    const ctx = tenantContext(request);
    const result = await createRecommendation(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      input,
    );
    return reply.status(201).send(result);
  });

  app.patch('/sst/occupational-recommendations/:id', tenantDbGuard('sst.medical.read'), async (request, reply) => {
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
