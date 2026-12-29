import type { TenantBuilder } from './base';
import type {
  ComplianceArea,
  ComplianceCloseInput,
  ComplianceCloseResponse,
  ComplianceEffectiveStatus,
  ComplianceEvidenceInput,
  ComplianceInstanceDetailResponse,
  ComplianceListResponse,
  ComplianceSummaryResponse,
  ComplianceYearCloseResponse,
  ConvivenciaCase,
  ConvivenciaOverviewResponse,
  CreateComplianceInstanceInput,
  UpdateComplianceInstanceInput,
} from './types/compliance';

export const complianceEndpoints = (builder: TenantBuilder) => ({
  getComplianceSummary: builder.query<
    ComplianceSummaryResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/compliance/summary',
      params: args ?? {},
    }),
    providesTags: ['ComplianceAnnual'],
  }),
  getComplianceInstances: builder.query<
    ComplianceListResponse,
    {
      year?: number;
      area?: ComplianceArea;
      status?: ComplianceEffectiveStatus;
      responsible_user_id?: string;
      site_id?: string;
      search?: string;
      from?: string;
      to?: string;
      limit?: number;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/compliance/instances',
      params: args ?? {},
    }),
    providesTags: ['ComplianceAnnual'],
  }),
  getComplianceInstance: builder.query<
    ComplianceInstanceDetailResponse,
    string
  >({
    query: (id) => `/v1/tenant/compliance/instances/${id}`,
    providesTags: ['ComplianceAnnual'],
  }),
  createComplianceInstance: builder.mutation<
    ComplianceInstanceDetailResponse,
    CreateComplianceInstanceInput
  >({
    query: (body) => ({
      url: '/v1/tenant/compliance/instances',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceAnnual', 'Notifications'],
  }),
  deleteComplianceInstance: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/compliance/instances/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['ComplianceAnnual', 'Notifications'],
  }),
  updateComplianceInstance: builder.mutation<
    ComplianceInstanceDetailResponse,
    { id: string; body: UpdateComplianceInstanceInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/compliance/instances/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: [
      'ComplianceAnnual',
      'Notifications',
      'SstManagement',
      'SstSelfAssessment',
    ],
  }),
  addComplianceEvidence: builder.mutation<
    ComplianceInstanceDetailResponse,
    { id: string; body: ComplianceEvidenceInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/compliance/instances/${id}/evidence`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceAnnual'],
  }),
  addComplianceComment: builder.mutation<
    ComplianceInstanceDetailResponse,
    { id: string; body: { body: string } }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/compliance/instances/${id}/comments`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceAnnual'],
  }),
  getComplianceYearClose: builder.query<
    ComplianceYearCloseResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/compliance/year-close',
      params: args ?? {},
    }),
    providesTags: ['ComplianceAnnual'],
  }),
  closeComplianceYear: builder.mutation<
    ComplianceCloseResponse,
    { year: number; body: ComplianceCloseInput }
  >({
    query: ({ year, body }) => ({
      url: `/v1/tenant/compliance/years/${year}/close`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceAnnual', 'Notifications'],
  }),
  getComplianceMy: builder.query<
    ComplianceListResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/compliance/my',
      params: args ?? {},
    }),
    providesTags: ['ComplianceAnnual'],
  }),
  getConvivenciaOverview: builder.query<
    ConvivenciaOverviewResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/compliance/convivencia/overview',
      params: args ?? {},
    }),
    providesTags: ['ComplianceConvivencia'],
  }),
  createConvivenciaCase: builder.mutation<
    ConvivenciaCase,
    {
      case_type: 'acoso_laboral' | 'conflicto' | 'otro';
      description: string;
      opened_at?: string;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/compliance/convivencia/cases',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceConvivencia'],
  }),
  updateConvivenciaCase: builder.mutation<
    ConvivenciaCase,
    {
      id: string;
      body: {
        status?: 'open' | 'in_followup' | 'closed';
        description?: string;
        assigned_to?: string | null;
      };
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/compliance/convivencia/cases/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['ComplianceConvivencia'],
  }),
  createSexualHarassmentReport: builder.mutation<
    {
      report_code: string;
      status: string;
      created_at: string;
      message: string;
    },
    { description: string; contact_preference?: string | null }
  >({
    query: (body) => ({
      url: '/v1/tenant/compliance/convivencia/sexual-harassment-report',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['ComplianceConvivencia', 'Notifications'],
  }),
  updateSexualHarassmentReport: builder.mutation<
    {
      id: string;
      report_code: string;
      status: string;
      created_at: string;
      updated_at: string;
    },
    { id: string; body: { status: 'received' | 'in_review' | 'closed' } }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/compliance/convivencia/sexual-harassment-reports/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['ComplianceConvivencia'],
  }),
});
