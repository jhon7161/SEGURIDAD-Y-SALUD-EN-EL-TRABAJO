import { ecosystemSources, type TenantBuilder } from './base';
import type {
  SstCoverageRule,
  SstCoverageRulesResponse,
  SstEcosystemCoverageResponse,
  SstEcosystemDesignInput,
  SstEcosystemOverview,
  SstEcosystemStandardDetail,
  SstEcosystemStandardsResponse,
  SstLegalEngineOverrideInput,
  SstLegalEngineResponse,
  SstStandardEvidence,
} from './types/ecosystem';
import type {
  SstSelfAssessmentResponse,
  SstWorkerPopulationInput,
  UpdateSstSelfAssessmentItemInput,
} from './types/management';
import type {
  SstResourceApprovalInput,
  SstStandardWorkspaceResponse,
  SstStandardWorkspaceStatus,
} from './types/standards';

export const ecosystemEndpoints = (builder: TenantBuilder) => ({
  getSstSelfAssessment: builder.query<
    SstSelfAssessmentResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/self-assessment',
      params: args ?? {},
    }),
    providesTags: ['SstSelfAssessment'],
  }),
  updateSstSelfAssessmentItem: builder.mutation<
    SstSelfAssessmentResponse,
    { id: string; body: UpdateSstSelfAssessmentItemInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/self-assessment/items/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstSelfAssessment'],
  }),
  updateSstSelfAssessmentPopulation: builder.mutation<
    SstSelfAssessmentResponse,
    { year: number; body: SstWorkerPopulationInput }
  >({
    query: ({ year, body }) => ({
      url: '/v1/tenant/sst/self-assessment/population',
      method: 'PUT',
      params: { year },
      body,
    }),
    invalidatesTags: ['SstSelfAssessment'],
  }),
  recalculateSstSelfAssessment: builder.mutation<
    SstSelfAssessmentResponse,
    { year: number }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/self-assessment/recalculate',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstSelfAssessment'],
  }),
  finalizeSstSelfAssessment: builder.mutation<
    SstSelfAssessmentResponse,
    { year: number }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/self-assessment/finalize',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstSelfAssessment'],
  }),
  getSstEcosystemOverview: builder.query<
    SstEcosystemOverview,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/ecosystem/overview',
      params: args ?? {},
    }),
    providesTags: ecosystemSources,
  }),
  listSstEcosystemStandards: builder.query<
    SstEcosystemStandardsResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/ecosystem/standards',
      params: args ?? {},
    }),
    providesTags: ecosystemSources,
  }),
  getSstEcosystemCoverage: builder.query<
    SstEcosystemCoverageResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/ecosystem/coverage',
      params: args ?? {},
    }),
    providesTags: ecosystemSources,
  }),
  getSstEcosystemCoverageRules: builder.query<
    SstCoverageRulesResponse,
    void
  >({
    query: () => '/v1/tenant/sst/ecosystem/coverage-rules',
    providesTags: ['SstEcosystem'],
  }),
  saveSstEcosystemCoverageRule: builder.mutation<
    SstCoverageRule,
    {
      code: string;
      body: Partial<
        Pick<
          SstCoverageRule,
          | 'require_self_assessment'
          | 'require_verification'
          | 'require_plan_activity'
          | 'require_training_activity'
          | 'require_indicator'
          | 'notes'
        >
      >;
    }
  >({
    query: ({ code, body }) => ({
      url: `/v1/tenant/sst/ecosystem/coverage-rules/${code}`,
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['SstEcosystem'],
  }),
  deleteSstEcosystemCoverageRule: builder.mutation<
    { ok: boolean },
    { code: string }
  >({
    query: ({ code }) => ({
      url: `/v1/tenant/sst/ecosystem/coverage-rules/${code}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstEcosystem'],
  }),
  getSstLegalEngine: builder.query<
    SstLegalEngineResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/legal-engine',
      params: args ?? {},
    }),
    providesTags: ['SstLegalEngine', 'SstEcosystem'],
  }),
  saveSstLegalOverride: builder.mutation<
    { target_type: string; target_key: string; applies: boolean },
    SstLegalEngineOverrideInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/legal-engine/overrides',
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['SstLegalEngine', 'SstEcosystem'],
  }),
  deleteSstLegalOverride: builder.mutation<
    { ok: boolean },
    { target_type: 'norm' | 'requirement'; target_key: string }
  >({
    query: ({ target_type, target_key }) => ({
      url: `/v1/tenant/sst/legal-engine/overrides/${target_type}/${encodeURIComponent(target_key)}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstLegalEngine', 'SstEcosystem'],
  }),
  getSstEcosystemStandard: builder.query<
    SstEcosystemStandardDetail,
    { code: string; year?: number }
  >({
    query: ({ code, year }) => ({
      url: `/v1/tenant/sst/ecosystem/standards/${code}`,
      params: year ? { year } : undefined,
    }),
    providesTags: ecosystemSources,
  }),
  saveSstEcosystemDesign: builder.mutation<
    SstEcosystemOverview,
    { year: number; body: SstEcosystemDesignInput }
  >({
    query: ({ year, body }) => ({
      url: `/v1/tenant/sst/ecosystem/cycles/${year}/design`,
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['SstEcosystem'],
  }),
  publishSstEcosystemCycle: builder.mutation<
    SstEcosystemOverview,
    { year: number }
  >({
    query: ({ year }) => ({
      url: `/v1/tenant/sst/ecosystem/cycles/${year}/publish`,
      method: 'POST',
    }),
    invalidatesTags: ['SstEcosystem'],
  }),
  closeSstEcosystemCycle: builder.mutation<
    {
      closedYear: number;
      nextYear: number;
      closure: Record<string, unknown>;
    },
    { year: number }
  >({
    query: ({ year }) => ({
      url: `/v1/tenant/sst/ecosystem/cycles/${year}/close`,
      method: 'POST',
    }),
    invalidatesTags: ['SstEcosystem', 'SstSelfAssessment'],
  }),
  getSstStandardEvidence: builder.query<
    { items: SstStandardEvidence[] },
    { standard_code?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/standard-evidence',
      params: args ?? {},
    }),
    providesTags: ['SstStandards'],
  }),
  verifySstEvidenceFile: builder.mutation<{ bytes: number }, string>({
    query: id => ({ url: `/v1/tenant/sst/standard-evidence/${id}/storage`, method: 'GET' }),
  }),
  createSstStandardEvidence: builder.mutation<
    { id: string },
    {
      year?: number;
      standard_code: string;
      title: string;
      entity_name?: string | null;
      file_path: string;
      file_name?: string | null;
      signed_date?: string | null;
      expires_at?: string | null;
      notes?: string | null;
      related_standard_codes?: string[];
      source_type?: string | null;
      source_id?: string | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/standard-evidence',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment', 'SstEcosystem', 'StandardWorkspace'],
  }),
  deleteSstStandardEvidence: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/standard-evidence/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment', 'SstEcosystem', 'StandardWorkspace'],
  }),
  getSstStandardWorkspace: builder.query<
    SstStandardWorkspaceResponse,
    { code: string; year?: number }
  >({
    query: ({ code, year }) => ({
      url: `/v1/tenant/sst/standards/${code}/workspace`,
      params: year ? { year } : undefined,
    }),
    providesTags: ['StandardWorkspace'],
  }),
  saveSstStandardRecord: builder.mutation<
    SstStandardWorkspaceResponse,
    {
      code: string;
      year?: number;
      body: {
        payload: Record<string, unknown>;
        status?: 'draft' | 'in_progress' | 'complete' | 'verified';
        resource_approval?: SstResourceApprovalInput;
        summary?: string | null;
        responsible_user_id?: string | null;
        responsible_employee_id?: string | null;
        due_date?: string | null;
      };
    }
  >({
    query: ({ code, year, body }) => ({
      url: `/v1/tenant/sst/standards/${code}/record`,
      method: 'PUT',
      params: year ? { year } : undefined,
      body,
    }),
    invalidatesTags: [
      'StandardWorkspace',
      'SstSelfAssessment',
      'SstStandards',
      'SstPolicies',
    ],
  }),
  overrideSstStandardStatus: builder.mutation<
    SstStandardWorkspaceResponse,
    {
      code: string;
      year?: number;
      body: {
        status: SstStandardWorkspaceStatus | null;
        reason: string;
      };
    }
  >({
    query: ({ code, year, body }) => ({
      url: `/v1/tenant/sst/standards/${code}/override`,
      method: 'POST',
      params: year ? { year } : undefined,
      body: { ...body, year },
    }),
    invalidatesTags: [
      'StandardWorkspace',
      'SstSelfAssessment',
      'SstStandards',
    ],
  }),
});
