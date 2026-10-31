import type { FastifyPluginAsync } from 'fastify';
import {
  createSociodemographicField,
  deleteSociodemographicField,
  getMySociodemographic,
  listEmployeeSizes,
  listSociodemographicFields,
  listSociodemographicProfiles,
  updateEmployeeSociodemographic,
  updateMySociodemographic,
  updateSociodemographicField,
} from '../../modules/tenant/employees/sociodemographic-service.js';
import {
  createSociodemographicFieldSchema,
  listSizesQuerySchema,
  listSociodemographicQuerySchema,
  sociodemographicFieldParamsSchema,
  updateSociodemographicFieldSchema,
  updateSociodemographicProfileSchema,
} from '../../modules/tenant/employees/sociodemographic-schemas.js';
import { employeeParamsSchema } from '../../modules/tenant/employees/schemas.js';
import {
  tenantContext,
  tenantDbAnyGuard,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const sociodemographicRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/employees/sociodemographic',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const query = listSociodemographicQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listSociodemographicProfiles(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        {
          search: query.search,
          siteId: query.site_id,
          areaId: query.area_id,
          positionId: query.position_id,
          gender: query.gender,
          completion: query.completion,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/sizes',
    tenantDbAnyGuard(['employee.read', 'sst.read']),
    async (request, reply) => {
      const query = listSizesQuerySchema.parse(request.query);
      const context = tenantContext(request);
      const result = await listEmployeeSizes(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        {
          search: query.search,
          siteId: query.site_id,
          areaId: query.area_id,
          positionId: query.position_id,
          gender: query.gender,
        },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/employees/sociodemographic-fields',
    tenantDbGuard('employee.read'),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await listSociodemographicFields(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/employees/sociodemographic-fields',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const input = createSociodemographicFieldSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createSociodemographicField(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/employees/sociodemographic-fields/:id',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const params = sociodemographicFieldParamsSchema.parse(request.params);
      const input = updateSociodemographicFieldSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateSociodemographicField(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );

  app.delete(
    '/employees/sociodemographic-fields/:id',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const params = sociodemographicFieldParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const result = await deleteSociodemographicField(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
      );
      return reply.send(result);
    },
  );

  // Rutas del colaborador autenticado. Van antes de /employees/:id.
  app.get(
    '/employees/me/sociodemographic',
    tenantSessionGuard(),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await getMySociodemographic(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.put(
    '/employees/me/sociodemographic',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = updateSociodemographicProfileSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateMySociodemographic(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        input,
      );
      return reply.send(result);
    },
  );

  app.put(
    '/employees/:id/sociodemographic',
    tenantDbGuard('employee.update'),
    async (request, reply) => {
      const params = employeeParamsSchema.parse(request.params);
      const input = updateSociodemographicProfileSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateEmployeeSociodemographic(
        app.db,
        {
          tenantId: context.tenantId,
          userId: context.userId,
          requestId: context.requestId,
        },
        params.id,
        input,
      );
      return reply.send(result);
    },
  );
};

export default sociodemographicRoutes;
