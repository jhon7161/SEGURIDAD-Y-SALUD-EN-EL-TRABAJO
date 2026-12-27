import {
  areaProfile,
  profileParams,
  profileInput,
} from '../../modules/tenant/hygiene/area-profile.js';
import type { FastifyPluginAsync } from 'fastify';
import {
  acknowledgeAlert,
  closeAlert,
  createAreaEvidence,
  createDosimetry,
  createMeasurement,
  getDashboard,
  getHygieneLimits,
  getHygieneConfig,
  updateHygieneConfig,
  listAlerts,
  listAreaEvidence,
  listAreas,
  listDosimetry,
  listMeasurements,
  upsertCharacterization,
} from '../../modules/tenant/hygiene/service.js';
import {
  acknowledgeAlertSchema,
  alertParamsSchema,
  areaEvidenceSchema,
  areaParamsSchema,
  characterizationSchema,
  closeAlertSchema,
  dosimetrySchema,
  hygieneAlertsQuerySchema,
  hygieneAreasQuerySchema,
  hygieneConfigSchema,
  hygieneDashboardQuerySchema,
  hygieneDosimetryQuerySchema,
  hygieneMeasurementsQuerySchema,
  measurementSchema,
} from '../../modules/tenant/hygiene/schemas.js';
import {
  tenantCompanyAdminGuard,
  tenantContext,
  tenantDbGuard,
} from './guards.js';

const hygieneRoutes: FastifyPluginAsync = async (app) => {
  const profileUrl = '/sst/hygiene/areas/:areaId/profile/:year';
  app.get(profileUrl, tenantDbGuard('sst.read'), async (request) =>
    areaProfile(
      app.db,
      tenantContext(request),
      profileParams.parse(request.params),
    ),
  );
  app.put(profileUrl, tenantDbGuard('sst.manage'), async (request) =>
    areaProfile(
      app.db,
      tenantContext(request),
      profileParams.parse(request.params),
      profileInput.parse(request.body),
    ),
  );
  app.get(
    '/sst/hygiene/limits',
    tenantDbGuard('sst.read'),
    async (_request, reply) => {
      return reply.send(getHygieneLimits());
    },
  );

  app.get(
    '/sst/hygiene/config',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await getHygieneConfig(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.send(result);
    },
  );

  app.put(
    '/sst/hygiene/config',
    tenantCompanyAdminGuard(),
    async (request, reply) => {
      const input = hygieneConfigSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateHygieneConfig(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        input.enabled,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/hygiene/areas',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = hygieneAreasQuerySchema.parse(request.query);
      const result = await listAreas(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { siteId: query.site_id, search: query.search },
      );
      return reply.send(result);
    },
  );

  app.put(
    '/sst/hygiene/areas/:areaId/characterization',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = areaParamsSchema.parse(request.params);
      const input = characterizationSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await upsertCharacterization(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.areaId,
        input,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/hygiene/areas/:areaId/evidence',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const params = areaParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await listAreaEvidence(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.areaId,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/hygiene/areas/:areaId/evidence',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = areaParamsSchema.parse(request.params);
      const input = areaEvidenceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createAreaEvidence(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.areaId,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/sst/hygiene/measurements',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = hygieneMeasurementsQuerySchema.parse(request.query);
      const result = await listMeasurements(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          areaId: query.area_id,
          factor: query.factor,
          year: query.year,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/hygiene/measurements',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = measurementSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createMeasurement(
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

  app.get(
    '/sst/hygiene/dosimetry',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = hygieneDosimetryQuerySchema.parse(request.query);
      const result = await listDosimetry(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          areaId: query.area_id,
          year: query.year,
          employeeId: query.employee_id,
          search: query.search,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/hygiene/dosimetry',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = dosimetrySchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createDosimetry(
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

  app.get(
    '/sst/hygiene/alerts',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = hygieneAlertsQuerySchema.parse(request.query);
      const result = await listAlerts(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        {
          status: query.status,
          severity: query.severity,
          areaId: query.area_id,
        },
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/hygiene/alerts/:id/acknowledge',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = alertParamsSchema.parse(request.params);
      const input = acknowledgeAlertSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await acknowledgeAlert(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input.corrective_action,
      );
      return reply.send(result);
    },
  );

  app.post(
    '/sst/hygiene/alerts/:id/close',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = alertParamsSchema.parse(request.params);
      const input = closeAlertSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await closeAlert(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
        input.resolution_notes,
      );
      return reply.send(result);
    },
  );

  app.get(
    '/sst/hygiene/dashboard',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const query = hygieneDashboardQuerySchema.parse(request.query);
      const result = await getDashboard(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { year: query.year, areaId: query.area_id },
      );
      return reply.send(result);
    },
  );
};

export default hygieneRoutes;
