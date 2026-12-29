import Fastify, { type FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { corsOrigins, env } from './config/env.js';
import { AppError } from './lib/errors.js';
import { loggerOptions } from './lib/logger.js';
import dbPlugin from './plugins/db.js';
import authRoutes from './routes/auth.js';
import healthRoutes from './routes/health.js';

import publicRoutes from './routes/public.js';
import platformPlanRoutes from './routes/platform/plans.js';
import platformTenantRoutes from './routes/platform/tenants.js';
import tenantSettingsRoutes from './routes/tenant/settings.js';
import tenantSiteRoutes from './routes/tenant/sites.js';
import tenantRoleRoutes from './routes/tenant/roles.js';
import tenantJobProfileRoutes from './routes/tenant/job-profiles.js';
import tenantEmployeeRoutes from './routes/tenant/employees.js';
import tenantOnboardingRoutes from './routes/tenant/onboarding.js';
import tenantRecruitmentRoutes from './routes/tenant/recruitment.js';
import tenantComplianceRoutes from './routes/tenant/compliance.js';
import tenantPayrollRoutes from './routes/tenant/payroll.js';
import tenantAffiliationRoutes from './routes/tenant/affiliations.js';
import tenantEmoRoutes from './routes/tenant/emo.js';
import tenantRelocationRoutes from './routes/tenant/relocations.js';
import tenantHygieneRoutes from './routes/tenant/hygiene.js';
import tenantRiskRoutes from './routes/tenant/risks.js';
import tenantProfesiogramRoutes from './routes/tenant/profesiograms.js';
import tenantEppRoutes from './routes/tenant/epp.js';
import tenantSstRoutes from './routes/tenant/sst.js';
import tenantSstActivitiesRoutes from './routes/tenant/sst-activities.js';
import tenantSstEcosystemRoutes from './routes/tenant/sst-ecosystem.js';
import tenantSstLegalEngineRoutes from './routes/tenant/sst-legal-engine.js';
import tenantSstStandardsRoutes from './routes/tenant/sst-standards.js';
import tenantSstCourseRoutes from './routes/tenant/sst-courses.js';
import tenantSstCampaignRoutes from './routes/tenant/sst-campaign.js';
import tenantSstManagementRoutes from './routes/tenant/sst-management.js';
import tenantEconomicActivityRoutes from './routes/tenant/economic-activity.js';
import tenantSstWorkspaceRoutes from './routes/tenant/sst-workspaces.js';
import tenantSstCommunicationRoutes from './routes/tenant/sst-communication.js';
import tenantSstEquipmentRoutes from './routes/tenant/sst-equipment.js';
import tenantSstAuditRoutes from './routes/tenant/sst-audits.js';
import tenantSstMatrixRoutes from './routes/tenant/sst-matrices.js';
import tenantSstPolicyRoutes from './routes/tenant/sst-policies.js';
import tenantSstIndicatorRoutes from './routes/tenant/sst-indicators.js';
import tenantSstCaseRoutes from './routes/tenant/sst-cases.js';
import tenantSgsstRoutes from './routes/tenant/sgsst.js';
import tenantSstAccountabilityRoutes from './routes/tenant/sst-accountability.js';
import tenantSociodemographicRoutes from './routes/tenant/sociodemographic.js';
import tenantStabilityRoutes from './routes/tenant/stability.js';
import tenantCommitteeRoutes from './routes/tenant/committees.js';
import thOrganizationRoutes from './routes/tenant/th-organization.js';
import tenantUserRoutes from './routes/tenant/users.js';
import tenantEmployeeRequestRoutes from './routes/tenant/employee-requests.js';
import tenantContractRoutes from './routes/tenant/contracts.js';
import tenantEmergencyRoutes from './routes/tenant/emergency.js';
import tenantStorageRoutes from './routes/tenant/storage.js';
import tenantInductionRoutes from './routes/tenant/induction.js';
import tenantComplianceAnnualRoutes from './routes/tenant/compliance-annual.js';
import tenantPesvRoutes from './routes/tenant/pesv.js';
import platformComplianceRoutes from './routes/platform/compliance.js';

export interface BuildAppOptions {
  pool?: Pool;
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: loggerOptions,
    trustProxy: true,
    bodyLimit: 1_048_576,
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
          request_id: request.id,
        },
      });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Datos inválidos',
          details: error.issues,
          request_id: request.id,
        },
      });
    }

    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      const code =
        statusCode === 404
          ? 'not_found'
          : statusCode === 403
            ? 'forbidden'
            : statusCode === 401
              ? 'unauthorized'
              : 'bad_request';
      return reply.status(statusCode).send({
        error: {
          code,
          message: (error as Error).message,
          details: null,
          request_id: request.id,
        },
      });
    }

    request.log.error({ err: error }, 'unhandled error');
    return reply.status(500).send({
      error: {
        code: 'internal_error',
        message: 'Error interno',
        request_id: request.id,
      },
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: {
        code: 'not_found',
        message: 'Ruta no encontrada',
        request_id: request.id,
      },
    }),
  );

  await app.register(helmet);
  await app.register(cors, {
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
  });

  await app.register(dbPlugin, { pool: options.pool });
  await app.register(healthRoutes);
  await app.register(authRoutes);

  await app.register(publicRoutes, { prefix: '/v1/public' });
  await app.register(platformTenantRoutes, { prefix: '/v1/platform' });
  await app.register(platformPlanRoutes, { prefix: '/v1/platform' });
  await app.register(platformComplianceRoutes, { prefix: '/v1/platform' });
  await app.register(tenantSettingsRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSiteRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantRoleRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantJobProfileRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEmployeeRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantOnboardingRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantRecruitmentRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantComplianceRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantPayrollRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantAffiliationRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEmoRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantRelocationRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantHygieneRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantRiskRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantProfesiogramRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEppRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstActivitiesRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstEcosystemRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstLegalEngineRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstStandardsRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstCourseRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstCampaignRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstManagementRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEconomicActivityRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstWorkspaceRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstCommunicationRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstEquipmentRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstAuditRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstMatrixRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstPolicyRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstIndicatorRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstCaseRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSgsstRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSstAccountabilityRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantSociodemographicRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantStabilityRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantCommitteeRoutes, { prefix: '/v1/tenant' });
  await app.register(thOrganizationRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantUserRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEmployeeRequestRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantContractRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantEmergencyRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantStorageRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantInductionRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantComplianceAnnualRoutes, { prefix: '/v1/tenant' });
  await app.register(tenantPesvRoutes, { prefix: '/v1/tenant' });

  return app;
}
