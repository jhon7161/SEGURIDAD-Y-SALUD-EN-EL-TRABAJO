import type { TenantBuilder } from './base';
import type {
  CreateSstEquipmentEventInput,
  CreateSstEquipmentInput,
  CreateSstEquipmentItemInput,
  SstEquipment,
  SstEquipmentEvent,
  SstEquipmentEventKind,
  SstEquipmentExpiration,
  SstEquipmentExpirationsQuery,
  SstEquipmentItem,
  SstEquipmentStatus,
  SstManagementRecord,
  SstManagementRecordStatus,
  SstManagementRecordType,
  SstMonthlyWorkHours,
  SstYearWorkHours,
} from './types/management';
import type {
  ApplySstActivityProfileResponse,
  SstActivityProfile,
  SstCriticalActivityCatalogItem,
  SstEconomicActivity,
  SstHighRiskCandidate,
  SstRiskLevel,
  SstTenantActivityResponse,
  SstTenantCriticalActivity,
  UpdateSstTenantActivityInput,
} from './types/standards';

export const managementEndpoints = (builder: TenantBuilder) => ({
  getSstMonthlyHours: builder.query<
    SstMonthlyWorkHours,
    { month: string }
  >({
    query: ({ month }) => ({
      url: '/v1/tenant/sst/indicators/monthly-hours',
      params: { month },
    }),
    providesTags: ['Shifts'],
  }),
  getSstYearHours: builder.query<SstYearWorkHours, { year: number }>({
    query: ({ year }) => ({
      url: '/v1/tenant/sst/indicators/monthly-hours',
      params: { year },
    }),
    providesTags: ['Shifts'],
  }),
  getSstManagementRecords: builder.query<
    { items: SstManagementRecord[] },
    {
      year?: number;
      record_type?: string;
      status?: string;
      standard_code?: string;
      risk_assessment_id?: string;
      site_id?: string;
      search?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/management-records',
      params: args ?? {},
    }),
    providesTags: ['SstManagement'],
  }),
  createSstManagementRecord: builder.mutation<
    { id: string },
    {
      record_type: SstManagementRecordType;
      standard_codes?: string[];
      title: string;
      description?: string | null;
      site_id?: string | null;
      responsible_user_id?: string | null;
      responsible_employee_id?: string | null;
      start_date?: string | null;
      due_date?: string | null;
      status?: SstManagementRecordStatus;
      progress?: number;
      evidence_path?: string | null;
      evidence_name?: string | null;
      signed_date?: string | null;
      metadata?: Record<string, unknown>;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/management-records',
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'SstManagement',
      'StandardWorkspace',
      'SstStandards',
      'SstEcosystem',
      'SstSelfAssessment',
      'SstCampaign',
      'EmployeeRequestInbox',
      'EmployeeRequests',
      'Shifts',
    ],
  }),
  updateSstManagementRecord: builder.mutation<
    { id: string },
    {
      id: string;
      body: Partial<{
        record_type: SstManagementRecordType;
        standard_codes: string[];
        title: string;
        description: string | null;
        site_id: string | null;
        responsible_user_id: string | null;
        responsible_employee_id: string | null;
        start_date: string | null;
        due_date: string | null;
        status: SstManagementRecordStatus;
        progress: number;
        evidence_path: string | null;
        evidence_name: string | null;
        signed_date: string | null;
        metadata: Record<string, unknown>;
      }>;
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/management-records/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: [
      'SstManagement',
      'StandardWorkspace',
      'SstStandards',
      'SstEcosystem',
      'SstSelfAssessment',
      'SstCampaign',
      'EmployeeRequestInbox',
      'EmployeeRequests',
      'Shifts',
    ],
  }),
  deleteSstManagementRecord: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/management-records/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: [
      'SstManagement',
      'StandardWorkspace',
      'SstStandards',
      'SstEcosystem',
      'SstSelfAssessment',
      'SstCampaign',
      'EmployeeRequestInbox',
      'EmployeeRequests',
      'Shifts',
    ],
  }),
  getSstEquipment: builder.query<
    { items: SstEquipment[] },
    {
      search?: string;
      site_id?: string;
      area_id?: string;
      status?: SstEquipmentStatus;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/equipment',
      params: args ?? {},
    }),
    providesTags: ['SstEquipment'],
  }),
  getSstEquipmentItems: builder.query<
    { items: SstEquipmentItem[] },
    string
  >({
    query: (equipmentId) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/items`,
    }),
    providesTags: ['SstEquipment'],
  }),
  createSstEquipmentItem: builder.mutation<
    { id: string },
    { equipmentId: string; body: CreateSstEquipmentItemInput }
  >({
    query: ({ equipmentId, body }) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/items`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstEquipment'],
  }),
  updateSstEquipmentItem: builder.mutation<
    { id: string },
    {
      equipmentId: string;
      itemId: string;
      body: Partial<CreateSstEquipmentItemInput>;
    }
  >({
    query: ({ equipmentId, itemId, body }) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/items/${itemId}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstEquipment'],
  }),
  deleteSstEquipmentItem: builder.mutation<
    { ok: boolean },
    { equipmentId: string; itemId: string }
  >({
    query: ({ equipmentId, itemId }) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/items/${itemId}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstEquipment'],
  }),
  getSstEquipmentExpirations: builder.query<
    { items: SstEquipmentExpiration[] },
    SstEquipmentExpirationsQuery | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/equipment/expirations',
      params: args ?? {},
    }),
    providesTags: ['SstEquipment'],
  }),
  createSstEquipment: builder.mutation<
    { id: string },
    CreateSstEquipmentInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/equipment',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
  }),
  updateSstEquipment: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateSstEquipmentInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/equipment/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
  }),
  getSstEquipmentEvents: builder.query<
    { items: SstEquipmentEvent[] },
    {
      equipment_id?: string;
      kind?: SstEquipmentEventKind;
      limit?: number;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/equipment/events',
      params: args ?? {},
    }),
    providesTags: ['SstEquipment'],
  }),
  createSstEquipmentEvent: builder.mutation<
    { id: string },
    { equipmentId: string; body: CreateSstEquipmentEventInput }
  >({
    query: ({ equipmentId, body }) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/events`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
  }),
  deleteSstEquipmentEvent: builder.mutation<
    { ok: boolean },
    { equipmentId: string; eventId: string }
  >({
    query: ({ equipmentId, eventId }) => ({
      url: `/v1/tenant/sst/equipment/${equipmentId}/events/${eventId}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
  }),
  getSstEconomicActivities: builder.query<
    {
      items: SstEconomicActivity[];
      total: number;
      page: number;
      page_size: number;
    },
    {
      search?: string;
      risk?: SstRiskLevel;
      section?: string;
      division?: string;
      page?: number;
      page_size?: number;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/economic-activities',
      params: args ?? undefined,
    }),
    providesTags: ['EconomicActivity'],
  }),
  getSstEconomicActivity: builder.query<SstTenantActivityResponse, void>({
    query: () => '/v1/tenant/sst/economic-activity',
    providesTags: ['EconomicActivity'],
  }),
  updateSstEconomicActivity: builder.mutation<
    SstTenantActivityResponse,
    UpdateSstTenantActivityInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/economic-activity',
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
  }),
  updateSstSiteEconomicActivity: builder.mutation<
    SstTenantActivityResponse,
    {
      siteId: string;
      body: {
        activity_code?: string | null;
        risk_override?: SstRiskLevel | null;
        risk_override_reason?: string | null;
      };
    }
  >({
    query: ({ siteId, body }) => ({
      url: `/v1/tenant/sst/economic-activity/sites/${siteId}`,
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
  }),
  applySstActivityProfile: builder.mutation<
    ApplySstActivityProfileResponse,
    { site_id?: string | null }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/economic-activity/apply-profile',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
  }),
  getSstEconomicActivityPreview: builder.query<
    {
      activity: SstEconomicActivity;
      profile: SstActivityProfile | null;
      profile_pending: boolean;
    },
    string
  >({
    query: (code) => `/v1/tenant/sst/economic-activity/preview/${code}`,
    providesTags: ['EconomicActivity'],
  }),
  getSstCriticalActivities: builder.query<
    {
      catalog: SstCriticalActivityCatalogItem[];
      registered: SstTenantCriticalActivity[];
    },
    void
  >({
    query: () => '/v1/tenant/sst/critical-activities',
    providesTags: ['EconomicActivity'],
  }),
  getSstHighRiskCandidates: builder.query<
    { items: SstHighRiskCandidate[] },
    void
  >({
    query: () => '/v1/tenant/sst/high-risk-candidates',
    providesTags: ['StandardWorkspace', 'Profesiograms'],
  }),
  createSstCriticalActivity: builder.mutation<
    { id: string },
    {
      activity_code: string;
      site_id?: string | null;
      start_date?: string;
      end_date?: string | null;
      notes?: string | null;
      evidence_path?: string | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/critical-activities',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EconomicActivity', 'SstSelfAssessment'],
  }),
  deleteSstCriticalActivity: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/critical-activities/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EconomicActivity', 'SstSelfAssessment'],
  }),
});
