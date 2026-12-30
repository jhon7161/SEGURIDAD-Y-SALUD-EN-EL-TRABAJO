import type { TenantBuilder } from './base';
import type {
  SaveProfesiogramInput,
  SgsstCatalogDefinition,
  SgsstCatalogItem,
  SgsstCatalogItemInput,
  SgsstComponent,
  SgsstComponentSetting,
  SgsstRecord,
  SgsstRecordInput,
  SgsstRecordUpdateInput,
  SgsstSyncResult,
  SstParaclinical,
  SstProfesiogram,
  SstProfesiogramOverview,
  SstRiskAssessment,
  SstRiskAssessmentInput,
  SstRiskControl,
  SstRiskControlInput,
  SstRiskControlOverview,
  SstRiskMatrixResponse,
} from './types/risks';

export const risksEndpoints = (builder: TenantBuilder) => ({
  getRiskMatrix: builder.query<
    SstRiskMatrixResponse,
    {
      assessment_id?: string;
      area_id?: string;
      position_id?: string;
      level?: string;
      factor?: string;
      search?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/risk-matrix',
      params: args ?? {},
    }),
    providesTags: ['RiskMatrix'],
  }),
  createRiskAssessment: builder.mutation<
    SstRiskAssessment,
    SstRiskAssessmentInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/risk-assessments',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
  }),
  updateRiskAssessment: builder.mutation<
    SstRiskAssessment,
    { id: string; body: Partial<SstRiskAssessmentInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/risk-assessments/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
  }),
  deleteRiskAssessment: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/risk-assessments/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
  }),
  getRiskControls: builder.query<
    { items: SstRiskControl[] },
    string
  >({
    query: (assessmentId) =>
      `/v1/tenant/sst/risk-assessments/${assessmentId}/controls`,
    providesTags: ['RiskMatrix'],
  }),
  getAllRiskControls: builder.query<
    { items: SstRiskControlOverview[] },
    void
  >({
    query: () => '/v1/tenant/sst/risk-controls',
    providesTags: ['RiskMatrix'],
  }),
  getSgsstCatalog: builder.query<
    { components: SgsstComponent[]; services: SgsstComponent[] },
    void
  >({
    query: () => '/v1/tenant/sgsst/catalog',
    providesTags: ['Sgsst'],
  }),
  getSgsstComponent: builder.query<
    { component: SgsstComponent },
    string
  >({
    query: (code) => `/v1/tenant/sgsst/components/${code}`,
    providesTags: ['Sgsst'],
  }),
  getSgsstRecords: builder.query<
    { items: SgsstRecord[] },
    {
      component: string;
      section?: string;
      search?: string;
      status?: string;
    }
  >({
    query: (params) => ({
      url: '/v1/tenant/sgsst/records',
      params,
    }),
    providesTags: ['Sgsst'],
  }),
  createSgsstRecord: builder.mutation<SgsstRecord, SgsstRecordInput>({
    query: (body) => ({
      url: '/v1/tenant/sgsst/records',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Sgsst'],
  }),
  updateSgsstRecord: builder.mutation<
    SgsstRecord,
    { id: string; body: SgsstRecordUpdateInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sgsst/records/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Sgsst'],
  }),
  deleteSgsstRecord: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sgsst/records/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Sgsst'],
  }),
  syncSgsstComponent: builder.mutation<SgsstSyncResult, string>({
    query: (code) => ({
      url: `/v1/tenant/sgsst/components/${code}/sync`,
      method: 'POST',
    }),
    invalidatesTags: ['Sgsst'],
  }),
  getSgsstCatalogs: builder.query<
    { items: SgsstCatalogDefinition[] },
    void
  >({
    query: () => '/v1/tenant/sgsst/catalogs',
    providesTags: ['Sgsst'],
  }),
  getSgsstCatalogItems: builder.query<
    { items: SgsstCatalogItem[] },
    string
  >({
    query: (code) => `/v1/tenant/sgsst/catalogs/${code}/items`,
    providesTags: ['Sgsst'],
  }),
  createSgsstCatalogItem: builder.mutation<
    SgsstCatalogItem,
    { code: string; body: SgsstCatalogItemInput }
  >({
    query: ({ code, body }) => ({
      url: `/v1/tenant/sgsst/catalogs/${code}/items`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Sgsst'],
  }),
  updateSgsstCatalogItem: builder.mutation<
    SgsstCatalogItem,
    { id: string; body: Partial<SgsstCatalogItemInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sgsst/catalog-items/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Sgsst'],
  }),
  deleteSgsstCatalogItem: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sgsst/catalog-items/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Sgsst'],
  }),
  getSgsstComponentSettings: builder.query<
    { items: SgsstComponentSetting[] },
    void
  >({
    query: () => '/v1/tenant/sgsst/settings/components',
    providesTags: ['Sgsst'],
  }),
  updateSgsstComponentSetting: builder.mutation<
    { component_code: string; is_active: boolean },
    { code: string; is_active: boolean }
  >({
    query: ({ code, is_active }) => ({
      url: `/v1/tenant/sgsst/settings/components/${code}`,
      method: 'PATCH',
      body: { is_active },
    }),
    invalidatesTags: ['Sgsst'],
  }),
  createRiskControl: builder.mutation<
    { id: string },
    { assessmentId: string; body: SstRiskControlInput }
  >({
    query: ({ assessmentId, body }) => ({
      url: `/v1/tenant/sst/risk-assessments/${assessmentId}/controls`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['RiskMatrix', 'StandardWorkspace', 'SstEcosystem'],
  }),
  updateRiskControl: builder.mutation<
    { id: string },
    { id: string; body: Partial<SstRiskControlInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/risk-controls/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['RiskMatrix', 'StandardWorkspace', 'SstEcosystem'],
  }),
  getProfesiograms: builder.query<
    SstProfesiogramOverview,
    { position_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/profesiograms',
      params: args ?? {},
    }),
    providesTags: ['Profesiograms'],
  }),
  saveProfesiogram: builder.mutation<
    SstProfesiogram | null,
    SaveProfesiogramInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/profesiograms',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Profesiograms', 'EmoExams'],
  }),
  createSstParaclinical: builder.mutation<
    SstParaclinical,
    { name: string; category?: string | null }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/profesiograms/paraclinicals',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Profesiograms'],
  }),
});
