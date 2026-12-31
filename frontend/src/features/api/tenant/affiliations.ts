import type { TenantBuilder } from './base';
import type {
  Affiliation,
  AssignCompanyArlContractInput,
  CompanyArlContractsResponse,
  MyAffiliation,
} from './types/affiliations';

export const affiliationsEndpoints = (builder: TenantBuilder) => ({
  getAffiliations: builder.query<
    { items: Affiliation[] },
    { employee_id?: string; status?: string } | void
  >({
    query: (args) => ({ url: '/v1/tenant/affiliations', params: args ?? {} }),
    providesTags: ['Affiliations'],
  }),
  getMyAffiliations: builder.query<{ items: MyAffiliation[] }, void>({
    query: () => ({ url: '/v1/tenant/affiliations/me' }),
    providesTags: ['Affiliations'],
  }),
  getCompanyArlContracts: builder.query<
    CompanyArlContractsResponse,
    void
  >({
    query: () => '/v1/tenant/affiliations/company-arl',
    providesTags: ['Affiliations'],
  }),
  assignCompanyArlContract: builder.mutation<
    { id: string },
    AssignCompanyArlContractInput
  >({
    query: (body) => ({
      url: '/v1/tenant/affiliations/company-arl',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Affiliations', 'SstCampaign', 'Compliance', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
  assignAffiliation: builder.mutation<
    { id: string },
    {
      employee_id: string;
      entity_type?: 'eps' | 'arl' | 'pension' | 'compensation_fund';
      entity_name: string;
      affiliation_number?: string | null;
      start_date?: string;
      document_path?: string | null;
      notes?: string | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/affiliations',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Affiliations', 'Compliance', 'SstCampaign', 'EmployeeProfile', 'Onboarding', 'Shifts', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
  updateAffiliation: builder.mutation<
    { id: string },
    { id: string } & Record<string, unknown>
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/affiliations/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Affiliations', 'Compliance', 'SstCampaign', 'EmployeeProfile', 'Onboarding', 'Shifts', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
  terminateAffiliation: builder.mutation<
    { id: string; status: string },
    { id: string; end_date?: string; notes?: string | null }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/affiliations/${id}/terminate`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Affiliations', 'Compliance', 'SstCampaign', 'EmployeeProfile', 'Onboarding', 'Shifts', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
});
