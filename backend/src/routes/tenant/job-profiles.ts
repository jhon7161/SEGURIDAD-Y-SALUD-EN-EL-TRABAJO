import type { FastifyPluginAsync } from 'fastify';
import {
  createJobProfile,
  deleteJobProfile,
  getJobProfile,
  listJobProfiles,
  updateJobProfile,
} from '../../modules/tenant/job-profiles/service.js';
import {
  createJobProfileSchema,
  jobProfileParamsSchema,
  updateJobProfileSchema,
} from '../../modules/tenant/job-profiles/schemas.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const tenantJobProfileRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/job-profiles',
    tenantDbGuard('job_profile.read'),
    async (request, reply) => {
      const context = tenantContext(request);
      const result = await listJobProfiles(app.db, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.get(
    '/job-profiles/:id',
    tenantDbGuard('job_profile.read'),
    async (request, reply) => {
      const params = jobProfileParamsSchema.parse(request.params);
      const context = tenantContext(request);
      const result = await getJobProfile(app.db, params.id, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.post(
    '/job-profiles',
    tenantDbGuard('job_profile.manage'),
    async (request, reply) => {
      const input = createJobProfileSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await createJobProfile(app.db, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(201).send(result);
    },
  );

  app.patch(
    '/job-profiles/:id',
    tenantDbGuard('job_profile.manage'),
    async (request, reply) => {
      const params = jobProfileParamsSchema.parse(request.params);
      const input = updateJobProfileSchema.parse(request.body);
      const context = tenantContext(request);
      const result = await updateJobProfile(app.db, params.id, input, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.send(result);
    },
  );

  app.delete(
    '/job-profiles/:id',
    tenantDbGuard('job_profile.manage'),
    async (request, reply) => {
      const params = jobProfileParamsSchema.parse(request.params);
      const context = tenantContext(request);
      await deleteJobProfile(app.db, params.id, {
        tenantId: context.tenantId,
        userId: context.userId,
        requestId: context.requestId,
      });
      return reply.status(204).send();
    },
  );
};

export default tenantJobProfileRoutes;
