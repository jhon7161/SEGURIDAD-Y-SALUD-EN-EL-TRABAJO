import type { FastifyPluginAsync } from 'fastify';
import {
  courseEvidenceParamsSchema,
  courseEvidenceSchema,
  courseReviewSchema,
  courseRosterQuerySchema,
  managedCourseEvidenceSchema,
} from '../../modules/tenant/sst/course-schemas.js';
import {
  listCourseRoster,
  listMyCourses,
  registerCourseEvidence,
  reviewCourseEvidence,
} from '../../modules/tenant/sst/course-service.js';
import {
  tenantContext,
  tenantDbGuard,
  tenantSessionGuard,
} from './guards.js';

const sstCourseRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/courses',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = courseRosterQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listCourseRoster(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.get(
    '/sst/courses/mine',
    tenantSessionGuard(),
    async (request, reply) => {
      const query = courseRosterQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await listMyCourses(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        query.year,
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/courses/evidence',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const input = managedCourseEvidenceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await registerCourseEvidence(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/courses/mine/evidence',
    tenantSessionGuard(),
    async (request, reply) => {
      const input = courseEvidenceSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await registerCourseEvidence(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
          employeeId: ctx.employeeId,
        },
        input,
        { selfOnly: true },
      );
      return reply.status(201).send(result);
    },
  );

  app.post(
    '/sst/courses/:id/review',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = courseEvidenceParamsSchema.parse(request.params);
      const input = courseReviewSchema.parse(request.body);
      const ctx = tenantContext(request);
      const result = await reviewCourseEvidence(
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
      return reply.send(result);
    },
  );
};

export default sstCourseRoutes;
