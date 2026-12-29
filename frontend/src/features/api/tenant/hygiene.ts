import type { TenantBuilder } from './base';
import type {
  AreaEvidenceItem,
  DosimetryRecord,
  HygieneAlert,
  HygieneArea,
  HygieneConfigResponse,
  HygieneDashboard,
  HygieneLimitsResponse,
  HygieneMeasurement,
} from './types/hygiene';

export const hygieneEndpoints = (builder: TenantBuilder) => ({
  getHygieneLimits: builder.query<HygieneLimitsResponse, void>({
    query: () => '/v1/tenant/sst/hygiene/limits',
    providesTags: [],
  }),
  getHygieneConfig: builder.query<HygieneConfigResponse, void>({
    query: () => '/v1/tenant/sst/hygiene/config',
    providesTags: ['HygieneConfig'],
  }),
  updateHygieneConfig: builder.mutation<
    HygieneConfigResponse,
    { enabled: string[] }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/hygiene/config',
      method: 'PUT',
      body,
    }),
    invalidatesTags: [
      'HygieneConfig',
      'HygieneDashboard',
      'HygieneMeasurements',
    ],
  }),
  getHygieneAreas: builder.query<
    { items: HygieneArea[] },
    { site_id?: string; search?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/hygiene/areas',
      params: args ?? {},
    }),
    providesTags: ['HygieneAreas'],
  }),
  updateHygieneCharacterization: builder.mutation<
    { id: string },
    { areaId: string; body: Record<string, unknown> }
  >({
    query: ({ areaId, body }) => ({
      url: `/v1/tenant/sst/hygiene/areas/${areaId}/characterization`,
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['HygieneAreas', 'HygieneDashboard', 'SstCampaign'],
  }),
  getHygieneEvidence: builder.query<
    { items: AreaEvidenceItem[] },
    string
  >({
    query: (areaId) => `/v1/tenant/sst/hygiene/areas/${areaId}/evidence`,
    providesTags: ['HygieneEvidence'],
  }),
  createHygieneEvidence: builder.mutation<
    { id: string },
    { areaId: string; body: Record<string, unknown> }
  >({
    query: ({ areaId, body }) => ({
      url: `/v1/tenant/sst/hygiene/areas/${areaId}/evidence`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['HygieneEvidence', 'HygieneAreas'],
  }),
  getHygieneMeasurements: builder.query<
    { items: HygieneMeasurement[] },
    { area_id?: string; factor?: string; year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/hygiene/measurements',
      params: args ?? {},
    }),
    providesTags: ['HygieneMeasurements'],
  }),
  createHygieneMeasurement: builder.mutation<
    { id: string; result: string; severity: string | null; reasons: string[] },
    Record<string, unknown>
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/hygiene/measurements',
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'HygieneMeasurements',
      'HygieneAreas',
      'HygieneAlerts',
      'HygieneDashboard',
    ],
  }),
  getHygieneDosimetry: builder.query<
    { items: DosimetryRecord[] },
    {
      area_id?: string;
      year?: number;
      employee_id?: string;
      search?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/hygiene/dosimetry',
      params: args ?? {},
    }),
    providesTags: ['HygieneDosimetry'],
  }),
  createHygieneDosimetry: builder.mutation<
    {
      id: string;
      result: string;
      severity: string | null;
      reasons: string[];
      annual_accumulated_msv: number;
    },
    Record<string, unknown>
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/hygiene/dosimetry',
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'HygieneDosimetry',
      'HygieneAlerts',
      'HygieneDashboard',
    ],
  }),
  getHygieneAlerts: builder.query<
    { items: HygieneAlert[] },
    { status?: string; severity?: string; area_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/hygiene/alerts',
      params: args ?? {},
    }),
    providesTags: ['HygieneAlerts'],
  }),
  acknowledgeHygieneAlert: builder.mutation<
    { id: string; status: string },
    { id: string; corrective_action: string }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/hygiene/alerts/${id}/acknowledge`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['HygieneAlerts', 'HygieneDashboard'],
  }),
  closeHygieneAlert: builder.mutation<
    { id: string; status: string },
    { id: string; resolution_notes: string }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/hygiene/alerts/${id}/close`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['HygieneAlerts', 'HygieneDashboard'],
  }),
  getHygieneDashboard: builder.query<
    HygieneDashboard,
    { year?: number; area_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/hygiene/dashboard',
      params: args ?? {},
    }),
    providesTags: ['HygieneDashboard'],
  }),
});
