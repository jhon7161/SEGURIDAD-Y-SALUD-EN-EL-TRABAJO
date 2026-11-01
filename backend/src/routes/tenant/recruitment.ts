import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  addStage,
  approveRequisition,
  applyToVacancy,
  createRequisition,
  createVacancy,
  decide,
  hire,
  getApplicationResumePath,
  listApplications,
  listApplicationStages,
  updateStage,
  listRequisitions,
  listVacancies,
  publishVacancy,
  updateRequisition,
  listPublicVacancies,
} from '../../modules/tenant/recruitment/service.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';
import { getRecruitmentMetrics } from '../../modules/tenant/recruitment/metrics-service.js';
import { recruitmentMetricsQuerySchema } from '../../modules/tenant/recruitment/metrics-schemas.js';
import {
  createSelectionInterview,
  deleteSelectionInterview,
  listSelectionInterviews,
  updateSelectionInterview,
} from '../../modules/tenant/recruitment/interview-service.js';
import {
  applicationInterviewsParamsSchema,
  createSelectionInterviewSchema,
  listSelectionInterviewsQuerySchema,
  selectionInterviewParamsSchema,
  updateSelectionInterviewSchema,
} from '../../modules/tenant/recruitment/interview-schemas.js';
import {
  applicationParamsSchema,
  createRequisitionSchema,
  createVacancySchema,
  decisionSchema,
  interpretDiscSchema,
  requisitionParamsSchema,
  stageSchema,
  stageParamsSchema,
  submitDiscSchema,
  updateStageSchema,
  updateRequisitionSchema,
  vacancyParamsSchema,
  hireSchema,
} from '../../modules/tenant/recruitment/schemas.js';
import {
  getDiscAssessment,
  interpretDiscAssessment,
  submitDiscAssessment,
} from '../../modules/tenant/recruitment/disc-service.js';
import { tenantContext, tenantDbAnyGuard, tenantDbGuard } from './guards.js';
import { AppError } from '../../lib/errors.js';

const recruitmentRoutes: FastifyPluginAsync = async (app) => {
  // Requisitions
  app.get('/recruitment/requisitions', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const r = await listRequisitions(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId });
    return reply.send(r);
  });
  app.post('/recruitment/requisitions', tenantDbGuard('recruitment.create'), async (request, reply) => {
    const input = createRequisitionSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await createRequisition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, input);
    return reply.status(201).send(r);
  });
  app.patch('/recruitment/requisitions/:id', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = requisitionParamsSchema.parse(request.params);
    const input = updateRequisitionSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await updateRequisition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, input);
    return reply.send(r);
  });
  app.post('/recruitment/requisitions/:id/approve', tenantDbGuard('requisition.approve'), async (request, reply) => {
    const params = requisitionParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await approveRequisition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, true);
    return reply.send(r);
  });
  app.post('/recruitment/requisitions/:id/reject', tenantDbGuard('requisition.approve'), async (request, reply) => {
    const params = requisitionParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await approveRequisition(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, false);
    return reply.send(r);
  });

  // Vacancies
  app.get('/recruitment/vacancies', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const r = await listVacancies(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId });
    return reply.send(r);
  });
  app.post('/recruitment/vacancies', tenantDbGuard('recruitment.create'), async (request, reply) => {
    const input = createVacancySchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await createVacancy(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, input);
    return reply.status(201).send(r);
  });
  app.post('/recruitment/vacancies/:id/publish', tenantDbGuard('vacancy.publish'), async (request, reply) => {
    const params = vacancyParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await publishVacancy(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, true);
    return reply.send(r);
  });
  app.post('/recruitment/vacancies/:id/unpublish', tenantDbGuard('vacancy.publish'), async (request, reply) => {
    const params = vacancyParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await publishVacancy(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, false);
    return reply.send(r);
  });

  // Applications
  app.get('/recruitment/metrics', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const query = recruitmentMetricsQuerySchema.parse(request.query);
    const ctx = tenantContext(request);
    const r = await getRecruitmentMetrics(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      { from: query.from, to: query.to, month: query.month },
    );
    return reply.header('Cache-Control', 'no-store').send(r);
  });
  app.get('/recruitment/applications', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const ctx = tenantContext(request);
    const vacancyId = z
      .object({ vacancy_id: z.string().uuid().optional() })
      .parse(request.query).vacancy_id;
    const r = await listApplications(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, vacancyId);
    return reply.send(r);
  });

  // Selection
  app.get('/recruitment/applications/:id/stages', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const params = applicationParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await listApplicationStages(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
    );
    return reply.send(r);
  });
  app.post('/recruitment/applications/:id/stages', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = applicationParamsSchema.parse(request.params);
    const input = stageSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await addStage(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, input);
    return reply.status(201).send(r);
  });
  app.patch('/recruitment/selection-stages/:id', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = stageParamsSchema.parse(request.params);
    const input = updateStageSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await updateStage(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(r);
  });

  // Prueba DISC y lectura del psicólogo
  app.get(
    '/recruitment/applications/:id/disc',
    tenantDbAnyGuard(['recruitment.read', 'selection.manage']),
    async (request, reply) => {
      const params = applicationParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const r = await getDiscAssessment(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
      );
      return reply.send(r);
    },
  );
  app.post(
    '/recruitment/applications/:id/disc',
    tenantDbAnyGuard(['recruitment.update', 'selection.manage']),
    async (request, reply) => {
      const params = applicationParamsSchema.parse(request.params);
      const input = submitDiscSchema.parse(request.body);
      const ctx = tenantContext(request);
      const r = await submitDiscAssessment(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input.answers,
      );
      return reply.status(201).send(r);
    },
  );
  app.patch(
    '/recruitment/applications/:id/disc/interpretation',
    tenantDbGuard('selection.manage'),
    async (request, reply) => {
      const params = applicationParamsSchema.parse(request.params);
      const input = interpretDiscSchema.parse(request.body);
      const ctx = tenantContext(request);
      const r = await interpretDiscAssessment(
        app.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
        params.id,
        input,
      );
      return reply.send(r);
    },
  );
  app.post('/recruitment/applications/:id/decide', tenantDbGuard('selection.manage'), async (request, reply) => {
    const params = applicationParamsSchema.parse(request.params);
    const input = decisionSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await decide(app.db, { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId }, params.id, input);
    return reply.send(r);
  });

  // Interview agenda
  app.get('/recruitment/interviews', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const query = listSelectionInterviewsQuerySchema.parse(request.query);
    const ctx = tenantContext(request);
    const r = await listSelectionInterviews(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      {
        applicationId: query.application_id,
        status: query.status,
        from: query.from,
        to: query.to,
        upcoming: query.upcoming === 'true',
        search: query.search,
      },
    );
    return reply.send(r);
  });

  app.post('/recruitment/applications/:applicationId/interviews', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = applicationInterviewsParamsSchema.parse(request.params);
    const input = createSelectionInterviewSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await createSelectionInterview(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.applicationId,
      input,
    );
    return reply.status(201).send(r);
  });

  app.patch('/recruitment/interviews/:id', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = selectionInterviewParamsSchema.parse(request.params);
    const input = updateSelectionInterviewSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await updateSelectionInterview(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(r);
  });

  app.delete('/recruitment/interviews/:id', tenantDbGuard('recruitment.update'), async (request, reply) => {
    const params = selectionInterviewParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const r = await deleteSelectionInterview(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
    );
    return reply.send(r);
  });

  // Resume download
  app.get('/recruitment/applications/:id/resume-url', tenantDbGuard('recruitment.read'), async (request, reply) => {
    const params = applicationParamsSchema.parse(request.params);
    const ctx = tenantContext(request);
    const path = await getApplicationResumePath(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
    );
    if (!path) {
      throw new AppError('not_found', 'No hay hoja de vida', 404);
    }
    const supabase = getSupabaseAdmin();
    if (!supabase) throw new AppError('internal_error', 'Storage no configurado', 500);
    const { data, error } = await supabase.storage
      .from('employee-documents')
      .createSignedUrl(path, 7200);
    if (error || !data?.signedUrl) {
      throw new AppError('not_found', 'No se pudo generar el enlace del CV', 404);
    }
    return reply.send({ signed_url: data.signedUrl, expires_in: 7200 });
  });

  // Hiring
  app.post('/recruitment/applications/:id/hire', tenantDbGuard('hiring.legal'), async (request, reply) => {
    const params = applicationParamsSchema.parse(request.params);
    const input = hireSchema.parse(request.body);
    const ctx = tenantContext(request);
    const r = await hire(
      app.db,
      { tenantId: ctx.tenantId, userId: ctx.userId, requestId: ctx.requestId },
      params.id,
      input,
    );
    return reply.send(r);
  });
};

export default recruitmentRoutes;
