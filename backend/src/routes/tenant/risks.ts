import { committeeIndicators, committeeAction } from '../../modules/tenant/risks/committee-indicators.js';
import { emergencyIndicators } from '../../modules/tenant/risks/emergency-indicators.js';
import { emergencyReadiness, drillAction } from '../../modules/tenant/risks/emergency-readiness.js';
import { eppCoverage } from '../../modules/tenant/risks/epp-coverage.js';
import { surveillance } from '../../modules/tenant/risks/surveillance.js';
import { z } from 'zod';
import { areaResults } from '../../modules/tenant/risks/area-results.js';
import {
  guideParams,
  guideInput,
  preventionGuides,
} from '../../modules/tenant/risks/prevention.js';
import {
  exposureProfile,
  exposureParams,
  exposureInput,
} from '../../modules/tenant/risks/exposure.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  createRiskAssessment,
  createRiskControl,
  deleteRiskAssessment,
  listAllRiskControls,
  listRiskControls,
  listRiskMatrix,
  updateRiskAssessment,
  updateRiskControl,
} from '../../modules/tenant/risks/service.js';
import {
  createRiskAssessmentSchema,
  createRiskControlSchema,
  riskAssessmentQuerySchema,
  riskParamsSchema,
  updateRiskAssessmentSchema,
  updateRiskControlSchema,
} from '../../modules/tenant/risks/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const riskRoutes: FastifyPluginAsync = async (app) => {
  app.get('/sst/risk-area-results/:year', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await areaResults(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.get('/sst/risk-area-results/:year/pending/:area', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const { area } = z.object({ area: z.union([z.string().uuid(), z.literal('unassigned')]) }).parse(request.params);
    const data = await areaResults(app.db, tenantContext(request), year, area);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.get('/sst/risk-area-results/:year/effectiveness', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await areaResults(app.db, tenantContext(request), year, undefined, true);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.get('/sst/surveillance-coverage/:year', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await surveillance(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.get('/sst/epp-coverage/:year', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await eppCoverage(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  const committeePath = '/sst/committee-indicators/:year';
  app.get(committeePath, tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await committeeIndicators(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.post(committeePath, tenantDbGuard('sst.manage'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const body = z.object({
      meeting: z.string().uuid(), due: z.string().date(),
      title: z.string().trim().min(3).max(150), responsible: z.string().trim().min(1).max(150), notify_user_id: z.string().uuid().optional(),
    }).parse(request.body);
    return reply.send(await committeeAction(app.db, tenantContext(request), year, body));
  });
  app.get('/sst/emergency-indicators/:year', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await emergencyIndicators(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.get('/sst/emergency-readiness/:year', tenantDbGuard('sst.read'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const data = await emergencyReadiness(app.db, tenantContext(request), year);
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.post('/sst/emergency-readiness/:year/actions', tenantDbGuard('sst.manage'), async (request, reply) => {
    const { year } = guideParams.parse(request.params);
    const body = z.object({
      id: z.string().uuid(), site: z.string().uuid(), due: z.string().date(),
      responsible: z.string().trim().min(1).max(150), notify_user_id: z.string().uuid().optional(), action: z.string().trim().min(3).max(2000),
    }).parse(request.body);
    return reply.send(await drillAction(app.db, tenantContext(request), year, body));
  });
  const guidePath = '/sst/prevention-guides/:year';
  app.get(guidePath, tenantDbGuard('sst.read'), async (request, reply) =>
    reply
      .header('Cache-Control', 'no-store')
      .send(
        await preventionGuides(
          app.db,
          tenantContext(request),
          guideParams.parse(request.params).year,
        ),
      ),
  );
  app.post(guidePath, tenantDbGuard('sst.manage'), async (request, reply) =>
    reply
      .code(201)
      .send(
        await preventionGuides(
          app.db,
          tenantContext(request),
          guideParams.parse(request.params).year,
          guideInput.parse(request.body),
        ),
      ),
  );
  const exposurePath = '/sst/exposure/:employeeId/:year';
  app.get(exposurePath, tenantDbGuard('sst.read'), async (request, reply) => {
    const data = await exposureProfile(
      app.db,
      tenantContext(request),
      exposureParams.parse(request.params),
    );
    return reply.header('Cache-Control', 'no-store').send(data);
  });
  app.post(
    exposurePath,
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const data = await exposureProfile(
        app.db,
        tenantContext(request),
        exposureParams.parse(request.params),
        exposureInput.parse(request.body),
      );
      return reply.code(201).send(data);
    },
  );
  app.get(
    '/sst/risk-matrix',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = riskAssessmentQuerySchema.parse(request.query);
      const result = await listRiskMatrix(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          assessmentId: query.assessment_id,
          areaId: query.area_id,
          positionId: query.position_id,
          level: query.level,
          factor: query.factor,
          search: query.search,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/risk-assessments',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createRiskAssessmentSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createRiskAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/risk-assessments/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = riskParamsSchema.parse(request.params);
      const input = updateRiskAssessmentSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateRiskAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/sst/risk-assessments/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = riskParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await deleteRiskAssessment(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/risk-controls',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listAllRiskControls(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/risk-assessments/:id/controls',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = riskParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await listRiskControls(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/risk-assessments/:id/controls',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = riskParamsSchema.parse(request.params);
      const input = createRiskControlSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createRiskControl(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/sst/risk-controls/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = riskParamsSchema.parse(request.params);
      const input = updateRiskControlSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateRiskControl(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );
};

export default riskRoutes;
