import type { FastifyPluginAsync } from 'fastify';
import {
  campaignQuerySchema,
  completeMissionSchema,
  skipMissionSchema,
} from '../../modules/tenant/sst/campaign-schemas.js';
import {
  completeMission,
  getCampaign,
  skipMission,
} from '../../modules/tenant/sst/campaign-service.js';
import { tenantContext, tenantDbGuard } from './guards.js';

const sstCampaignRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/sst/campaign',
    tenantDbGuard('sst.read'),
    async (request, reply) => {
      const query = campaignQuerySchema.parse(request.query);
      const ctx = tenantContext(request);
      const result = await getCampaign(
        app.db,
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          requestId: ctx.requestId,
        },
        { year: query.year, month: query.month },
      );
      return reply.header('Cache-Control', 'no-store').send(result);
    },
  );

  app.post(
    '/sst/campaign/missions/:id/complete',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = request.params as { id: string };
      const input = completeMissionSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await completeMission(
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

  app.post(
    '/sst/campaign/missions/:id/skip',
    tenantDbGuard('sst.manage'),
    async (request, reply) => {
      const params = request.params as { id: string };
      const input = skipMissionSchema.parse(request.body ?? {});
      const ctx = tenantContext(request);
      const result = await skipMission(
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

export default sstCampaignRoutes;
