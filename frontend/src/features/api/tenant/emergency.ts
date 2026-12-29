import type { TenantBuilder } from './base';
import type {
  CreateEmergencyBrigadeInput,
  CreateEmergencyContactInput,
  CreateEmergencyDrillInput,
  CreateEmergencyEvidenceInput,
  CreateEmergencyMemberInput,
  CreateEmergencyPlanInput,
  EmergencyContact,
  EmergencyOverview,
} from './types/emergency';

export const emergencyEndpoints = (builder: TenantBuilder) => ({
  getEmergencyOverview: builder.query<
    EmergencyOverview,
    { site_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/emergency',
      params: args ?? undefined,
    }),
    providesTags: ['EmergencyPlan'],
  }),
  getEmergencyContacts: builder.query<
    { items: EmergencyContact[] },
    void
  >({
    query: () => '/v1/tenant/sst/emergency/contacts',
    providesTags: ['EmergencyPlan'],
  }),
  createEmergencyContact: builder.mutation<
    { id: string },
    CreateEmergencyContactInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/emergency/contacts',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  updateEmergencyContact: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateEmergencyContactInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/emergency/contacts/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyContact: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/emergency/contacts/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  createEmergencyPlan: builder.mutation<
    { id: string },
    CreateEmergencyPlanInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/emergency/plans',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  updateEmergencyPlan: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateEmergencyPlanInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/emergency/plans/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyPlan: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/emergency/plans/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  createEmergencyBrigade: builder.mutation<
    { id: string },
    CreateEmergencyBrigadeInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/emergency/brigades',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  updateEmergencyBrigade: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateEmergencyBrigadeInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/emergency/brigades/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyBrigade: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/emergency/brigades/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  createEmergencyMember: builder.mutation<
    { id: string },
    { brigadeId: string; body: CreateEmergencyMemberInput }
  >({
    query: ({ brigadeId, body }) => ({
      url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  updateEmergencyMember: builder.mutation<
    { id: string },
    {
      brigadeId: string;
      memberId: string;
      body: Partial<CreateEmergencyMemberInput>;
    }
  >({
    query: ({ brigadeId, memberId, body }) => ({
      url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members/${memberId}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyMember: builder.mutation<
    { id: string },
    { brigadeId: string; memberId: string }
  >({
    query: ({ brigadeId, memberId }) => ({
      url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members/${memberId}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  createEmergencyDrill: builder.mutation<
    { id: string },
    CreateEmergencyDrillInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/emergency/drills',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  updateEmergencyDrill: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateEmergencyDrillInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/sst/emergency/drills/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyDrill: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/emergency/drills/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  createEmergencyEvidence: builder.mutation<
    { id: string },
    CreateEmergencyEvidenceInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/emergency/evidence',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
  deleteEmergencyEvidence: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/sst/emergency/evidence/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['EmergencyPlan'],
  }),
});
