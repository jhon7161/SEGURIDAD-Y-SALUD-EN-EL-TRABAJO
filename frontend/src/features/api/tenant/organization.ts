import type { TenantBuilder } from './base';
import type {
  PublicTenantPage,
} from './types/employees';
import type {
  TenantSettingsResponse,
  TenantSite,
  UpdateTenantSettingsInput,
} from './types/organization';
import type {
  Area,
  CreateTenantSiteInput,
  OrganizationOverviewResponse,
  PlantNeed,
  Position,
  Position360Response,
  TenantSitesResponse,
  UpdateTenantSiteInput,
} from './types/staffing';

export const organizationEndpoints = (builder: TenantBuilder) => ({
  getPublicTenantLogin: builder.query<Pick<PublicTenantPage, 'slug' | 'display_name'>, string>({
    query: (slug) => `/v1/public/tenants/${encodeURIComponent(slug)}/login`,
  }),
  getPublicTenantPage: builder.query<PublicTenantPage, string>({
    query: (slug) => `/v1/public/tenants/${slug}`,
    providesTags: [],
  }),
  getTenantSettings: builder.query<TenantSettingsResponse, void>({
    query: () => '/v1/tenant/settings',
    providesTags: ['TenantSettings'],
  }),
  updateTenantSettings: builder.mutation<
    TenantSettingsResponse,
    UpdateTenantSettingsInput
  >({
    query: (body) => ({
      url: '/v1/tenant/settings',
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['TenantSettings'],
  }),
  getTenantSites: builder.query<TenantSitesResponse, void>({
    query: () => '/v1/tenant/sites',
    providesTags: ['TenantSites'],
  }),
  createTenantSite: builder.mutation<TenantSite, CreateTenantSiteInput>({
    query: (body) => ({
      url: '/v1/tenant/sites',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['TenantSites'],
  }),
  updateTenantSite: builder.mutation<
    TenantSite,
    { id: string; body: UpdateTenantSiteInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sites/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['TenantSites'],
  }),
  getAreas: builder.query<{ items: Area[] }, void>({
    query: () => '/v1/tenant/th/areas',
    providesTags: ['Areas'],
  }),
  getOrganizationOverview: builder.query<OrganizationOverviewResponse, void>({
    query: () => '/v1/tenant/th/organization/overview',
    providesTags: ['Areas', 'Positions', 'Employees', 'RiskMatrix', 'EmoExams'],
  }),
  createArea: builder.mutation<{ id: string }, Partial<Area> & { name: string }>({
    query: (body) => ({ url: '/v1/tenant/th/areas', method: 'POST', body }),
    invalidatesTags: ['Areas'],
  }),
  getPositions: builder.query<{ items: Position[] }, void>({
    query: () => '/v1/tenant/th/positions',
    providesTags: ['Positions'],
  }),
  getPosition360: builder.query<Position360Response, string>({
    query: (id) => `/v1/tenant/th/positions/${id}/360`,
    providesTags: ['Positions', 'Employees', 'RiskMatrix', 'EppOverview'],
  }),
  createPosition: builder.mutation<{ id: string }, Partial<Position> & { name: string }>({
    query: (body) => ({ url: '/v1/tenant/th/positions', method: 'POST', body }),
    invalidatesTags: ['Positions'],
  }),
  getPlantNeeds: builder.query<{ items: PlantNeed[] }, void>({
    query: () => '/v1/tenant/th/plant-needs',
    providesTags: ['PlantNeeds'],
  }),
  upsertPlantNeed: builder.mutation<{ id: string }, { area_id: string; position_id: string; required_count: number; notes?: string | null }>({
    query: (body) => ({ url: '/v1/tenant/th/plant-needs', method: 'POST', body }),
    invalidatesTags: ['PlantNeeds'],
  }),
  deletePlantNeed: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({ url: `/v1/tenant/th/plant-needs/${id}`, method: 'DELETE' }),
    invalidatesTags: ['PlantNeeds'],
  }),
});
