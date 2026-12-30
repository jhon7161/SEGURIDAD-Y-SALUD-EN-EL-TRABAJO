import type { TenantBuilder } from './base';
import type {
  SstDesignationInput,
  SstResponsibility,
  SstResponsibilityAudience,
  SstRetirementInput,
} from './types/ecosystem';
import type {
  CreateSstCaseInput,
  SstAccountability,
  SstCaseDetail,
  SstCaseFilters,
  SstCaseListResponse,
  SstMatrixDetail,
  SstMatrixInput,
  SstMatrixPreviewResponse,
  SstMatrixSource,
  SstMatrixSourcesResponse,
  SstMatrixSummary,
  SstPolicyAcknowledgement,
  SstPolicyContent,
  SstPolicyPublication,
  SstPolicyState,
  TransferSstCaseInput,
  UpdateSstCaseInput,
} from './types/programs';
import type {
  SstAuditOverviewResponse,
  SstAuditResult,
  SstAuditReview,
  SstAuditSeverity,
  SstAuditStatus,
  SstStandardWorkspaceResponse,
} from './types/standards';

export const governanceEndpoints = (builder: TenantBuilder) => ({
  getSstAuditOverview: builder.query<
    SstAuditOverviewResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/audits/overview',
      params: args ?? {},
    }),
    providesTags: ['SstAudits'],
  }),
  getSstAudits: builder.query<
    { items: SstAuditReview[] },
    { year?: number; standard_code?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/audits',
      params: args ?? {},
    }),
    providesTags: ['SstAudits'],
  }),
  createSstAudit: builder.mutation<
    SstAuditReview,
    {
      standard_code: string;
      year?: number;
      audit_date?: string;
      result: SstAuditResult;
      severity?: SstAuditSeverity | null;
      findings: string;
      recommendation: string;
      due_date?: string | null;
      auditor_entity?: string;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/audits',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstAudits', 'StandardWorkspace'],
  }),
  updateSstAudit: builder.mutation<
    SstAuditReview,
    {
      id: string;
      body: Partial<{
        audit_date: string;
        result: SstAuditResult;
        severity: SstAuditSeverity | null;
        findings: string;
        recommendation: string;
        due_date: string | null;
        status: SstAuditStatus;
        auditor_entity: string;
      }>;
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/audits/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstAudits', 'StandardWorkspace'],
  }),
  getSstMinistryPackage: builder.query<
    SstStandardWorkspaceResponse & {
      generated_at: string;
      tenant_id: string;
    },
    { code: string; year?: number }
  >({
    query: ({ code, year }) => ({
      url: `/v1/tenant/sst/standards/${code}/ministry-package`,
      params: year ? { year } : undefined,
    }),
    providesTags: ['StandardWorkspace'],
  }),
  getSstResponsibilities: builder.query<
    { items: SstResponsibility[] },
    { standard_code?: string; audience?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/responsibilities',
      params: args ?? {},
    }),
    providesTags: ['SstStandards'],
  }),
  getMySstResponsibilities: builder.query<
    { items: SstResponsibility[] },
    void
  >({
    query: () => '/v1/tenant/sst/responsibilities/mine',
    providesTags: ['SstStandards'],
  }),
  createSstResponsibility: builder.mutation<
    { id: string },
    {
      standard_code?: string | null;
      audience: SstResponsibilityAudience;
      user_id?: string | null;
      employee_id?: string | null;
      position_id?: string | null;
      responsibility: string;
      evidence_path?: string | null;
      signed_date?: string | null;
      status?: 'active' | 'inactive';
      designation?: SstDesignationInput;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/responsibilities',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
  }),
  replaceSstCommitteeResponsibilities: builder.mutation<
    { deleted: number; inserted: number },
    {
      delete_ids: string[];
      responsibilities: Array<{
        standard_code?: string | null;
        audience: 'manager' | 'copasst' | 'convivencia';
        user_id?: string | null;
        employee_id?: string | null;
        position_id?: string | null;
        responsibility: string;
        signed_date?: string | null;
      }>;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/responsibilities/replace-committees',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
  }),
  updateSstResponsibility: builder.mutation<
    { id: string },
    {
      id: string;
      body: Partial<{
        standard_code: string | null;
        audience: SstResponsibilityAudience;
        user_id: string | null;
        employee_id: string | null;
        position_id: string | null;
        responsibility: string;
        evidence_path: string | null;
        signed_date: string | null;
        status: 'active' | 'inactive';
        designation: SstDesignationInput;
        retirement: SstRetirementInput;
      }>;
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/responsibilities/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
  }),
  deleteSstResponsibility: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/responsibilities/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
  }),
  getSstMatrices: builder.query<
    { items: SstMatrixSummary[] },
    void
  >({
    query: () => '/v1/tenant/sst/matrices',
    providesTags: ['SstMatrices'],
  }),
  getSstMatrixSources: builder.query<
    SstMatrixSourcesResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/matrices/sources',
      params: args ?? {},
    }),
    providesTags: ['SstMatrices'],
  }),
  previewSstMatrix: builder.mutation<
    SstMatrixPreviewResponse,
    {
      source_key: SstMatrixSource['key'];
      fields: string[];
      search?: string;
      limit?: number;
      year?: number;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/matrices/preview',
      method: 'POST',
      body,
    }),
  }),
  getSstMatrix: builder.query<SstMatrixDetail, string>({
    query: (id) => `/v1/tenant/sst/matrices/${id}`,
    providesTags: ['SstMatrices'],
  }),
  createSstMatrix: builder.mutation<SstMatrixDetail, SstMatrixInput>({
    query: (body) => ({
      url: '/v1/tenant/sst/matrices',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstMatrices'],
  }),
  updateSstMatrix: builder.mutation<
    SstMatrixDetail,
    { id: string; body: Partial<SstMatrixInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/matrices/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstMatrices'],
  }),
  deleteSstMatrix: builder.mutation<{ id: string; deleted: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/matrices/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstMatrices'],
  }),
  getSstPolicyState: builder.query<SstPolicyState, void>({
    query: () => '/v1/tenant/sst/policies/current',
    providesTags: ['SstPolicies'],
  }),
  publishSstPolicy: builder.mutation<
    {
      publication: SstPolicyPublication;
      version: string;
      published_at: string;
    },
    {
      payload: Record<string, unknown>;
      summary?: string | null;
      status?: 'draft' | 'in_progress' | 'complete' | 'verified';
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/policies/publish',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstPolicies', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  acknowledgeSstPolicy: builder.mutation<
    { acknowledged_at: string; policy_version: string },
    void
  >({
    query: () => ({
      url: '/v1/tenant/sst/policies/acknowledge',
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['SstPolicies'],
  }),
  getSstPolicyAcknowledgements: builder.query<
    { policy: SstPolicyContent; items: SstPolicyAcknowledgement[] },
    void
  >({
    query: () => '/v1/tenant/sst/policies/acknowledgements',
    providesTags: ['SstPolicies'],
  }),
  getSstAccountability: builder.query<
    SstAccountability,
    { year: number }
  >({
    query: ({ year }) => ({
      url: '/v1/tenant/sst/accountability',
      params: { year },
    }),
    providesTags: ['SstAccountability'],
  }),
  getSstCases: builder.query<
    SstCaseListResponse,
    SstCaseFilters | void
  >({
    query: (filters) => ({
      url: '/v1/tenant/sst/cases',
      params: filters ?? undefined,
    }),
    providesTags: ['SstCases'],
  }),
  getSstCase: builder.query<SstCaseDetail, string>({
    query: (id) => `/v1/tenant/sst/cases/${id}`,
    providesTags: ['SstCases'],
  }),
  createSstCase: builder.mutation<SstCaseDetail, CreateSstCaseInput>({
    query: (body) => ({
      url: '/v1/tenant/sst/cases',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
  }),
  updateSstCase: builder.mutation<
    SstCaseDetail,
    { id: string; body: UpdateSstCaseInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/cases/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
  }),
  transferSstCase: builder.mutation<
    SstCaseDetail,
    { id: string; body: TransferSstCaseInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/cases/${id}/transfers`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
  }),
  commentSstCase: builder.mutation<
    SstCaseDetail,
    { id: string; body: { body: string } }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/cases/${id}/comments`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCases', 'Notifications'],
  }),
});
