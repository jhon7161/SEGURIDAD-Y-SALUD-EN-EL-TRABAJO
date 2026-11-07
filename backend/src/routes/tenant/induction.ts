import type { FastifyPluginAsync } from 'fastify';
import {
  createInductionCourse,
  deleteInductionCourse,
  listInductionCertificates,
  listInductionCourseResults,
  listInductionCourses,
  listMyInductionCertificates,
  listMyInductionCourses,
  submitInductionAttempt,
  updateInductionCourse,
} from '../../modules/tenant/induction/service.js';
import {
  createInductionCourseSchema,
  inductionAttemptSchema,
  inductionCertificateQuerySchema,
  inductionCourseParamsSchema,
  updateInductionCourseSchema,
} from '../../modules/tenant/induction/schemas.js';
import { tenantContext, tenantDbGuard, tenantSessionGuard } from './guards.js';

const inductionRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/induction/courses',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listInductionCourses(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
      });
      return reply.header('Cache-Control', 'no-store').send({ items: result });
    },
  );

  app.post(
    '/induction/courses',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = createInductionCourseSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await createInductionCourse(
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
    '/induction/courses/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = inductionCourseParamsSchema.parse(request.params);
      const input = updateInductionCourseSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await updateInductionCourse(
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
    '/induction/courses/:id',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = inductionCourseParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      await deleteInductionCourse(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.status(204).send();
    },
  );

  app.get(
    '/induction/courses/:id/results',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = inductionCourseParamsSchema.parse(request.params);
      const ctx = tenantContext(request);
      const result = await listInductionCourseResults(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        params.id,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/induction/my-courses',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyInductionCourses(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      });
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/induction/my-courses/:id/attempts',
    tenantSessionGuard(),
    async (request, reply) => {
      const params = inductionCourseParamsSchema.parse(request.params);
      const input = inductionAttemptSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await submitInductionAttempt(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        params.id,
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.get(
    '/induction/certificates',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const query = inductionCertificateQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listInductionCertificates(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { kind: query.kind, courseId: query.course_id },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/induction/my-certificates',
    tenantSessionGuard(),
    async (request, reply) => {
      const ctx = tenantContext(request);
      const result = await listMyInductionCertificates(app.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        requestId: ctx.requestId,
        employeeId: ctx.employeeId,
      });
      return reply.header('Cache-Control', 'no-store').send({ items: result });
    },
  );
};

export default inductionRoutes;
