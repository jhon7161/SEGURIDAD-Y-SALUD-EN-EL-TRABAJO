import type { FastifyPluginAsync } from 'fastify';
import {
  getFreshAuthContext,
  isPlatformAdminUser,
} from '../modules/auth/context.js';
import { AppError } from '../lib/errors.js';
import { authenticate } from '../lib/auth.js';

const authRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/v1/auth/me',
    { preHandler: authenticate },
    async (request) => {
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      return {
        user_id: request.auth.userId,
        claims: request.auth.claims,
      };
    },
  );

  app.get(
    '/v1/auth/context',
    { preHandler: authenticate },
    async (request) => {
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      const claims = request.auth.claims;
      const tenantId = claims.tenant_id ?? null;
      const fresh = tenantId
        ? await getFreshAuthContext(app.db, {
            tenantId,
            userId: request.auth.userId,
            requestId: request.id,
          })
        : null;
      const dbPlatformAdmin = await isPlatformAdminUser(app.db, {
        userId: request.auth.userId,
        requestId: request.id,
      });

      return {
        user_id: request.auth.userId,
        tenant_id: tenantId,
        tenant_slug: fresh?.tenant_slug ?? null,
        membership_id: fresh?.membership_id ?? claims.membership_id ?? null,
        roles: fresh?.roles ?? claims.roles ?? [],
        permissions: fresh?.permissions ?? claims.permissions ?? [],
        site_ids: fresh?.site_ids ?? claims.site_ids ?? [],
        tenant_wide: fresh?.tenant_wide ?? claims.tenant_wide ?? false,
        employee_id: fresh?.employee_id ?? claims.employee_id ?? null,
        can_review_requests: fresh?.can_review_requests ?? false,
        enabled_features: fresh?.enabled_features ?? [],
        billing_status: claims.billing_status ?? null,
        read_only: claims.read_only ?? false,
        platform_admin: dbPlatformAdmin,
      };
    },
  );
};

export default authRoutes;
