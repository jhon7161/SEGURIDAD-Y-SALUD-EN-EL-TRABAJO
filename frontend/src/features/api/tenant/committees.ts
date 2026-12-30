import type { TenantBuilder } from './base';
import type {
  Committee,
  CommitteesResponse,
  ConformCommitteeInput,
  CreateCommitteeCandidateInput,
  CreateCommitteeInput,
  CreateCommitteeInspectionInput,
  CreateCommitteeMeetingInput,
  CreateCommitteeTrainingInput,
  UpdateCommitteeMeetingInput,
} from './types/committees';

export const committeesEndpoints = (builder: TenantBuilder) => ({
  getCommittees: builder.query<CommitteesResponse, { year?: number } | void>({
    query: (args) => ({
      url: '/v1/tenant/committees',
      params: args ?? {},
    }),
    providesTags: ['Committees'],
  }),
  createCommittee: builder.mutation<Committee, CreateCommitteeInput>({
    query: (body) => ({
      url: '/v1/tenant/committees',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees', 'Notifications'],
  }),
  openCommitteeNominations: builder.mutation<Committee, string>({
    query: (id) => ({
      url: `/v1/tenant/committees/${id}/open-nominations`,
      method: 'POST',
    }),
    invalidatesTags: ['Committees', 'Notifications'],
  }),
  createCommitteeCandidate: builder.mutation<
    Committee,
    { id: string; body: CreateCommitteeCandidateInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/candidates`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees'],
  }),
  updateCommitteeCandidate: builder.mutation<
    Committee,
    { id: string; candidateId: string; status: 'approved' | 'rejected' }
  >({
    query: ({ id, candidateId, status }) => ({
      url: `/v1/tenant/committees/${id}/candidates/${candidateId}`,
      method: 'PATCH',
      body: { status },
    }),
    invalidatesTags: ['Committees'],
  }),
  openCommitteeVoting: builder.mutation<Committee, string>({
    query: (id) => ({
      url: `/v1/tenant/committees/${id}/open-voting`,
      method: 'POST',
    }),
    invalidatesTags: ['Committees', 'Notifications'],
  }),
  castCommitteeVote: builder.mutation<
    { ok: boolean; candidate_id: string },
    { id: string; candidate_id: string }
  >({
    query: ({ id, candidate_id }) => ({
      url: `/v1/tenant/committees/${id}/vote`,
      method: 'POST',
      body: { candidate_id },
    }),
    invalidatesTags: ['Committees'],
  }),
  closeCommitteeVoting: builder.mutation<Committee, string>({
    query: (id) => ({
      url: `/v1/tenant/committees/${id}/close-voting`,
      method: 'POST',
    }),
    invalidatesTags: ['Committees'],
  }),
  conformCommittee: builder.mutation<
    Committee,
    { id: string; body: ConformCommitteeInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/conform`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees', 'Notifications'],
  }),
  uploadCommitteeAct: builder.mutation<
    Committee,
    { id: string; body: { file_path: string; file_name?: string | null; act_id?: string } }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/act`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees', 'ComplianceConvivencia'],
  }),
  createCommitteeMeeting: builder.mutation<
    Committee,
    { id: string; body: CreateCommitteeMeetingInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/meetings`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees', 'ComplianceConvivencia'],
  }),
  updateCommitteeMeeting: builder.mutation<
    Committee,
    { id: string; meetingId: string; body: UpdateCommitteeMeetingInput }
  >({
    query: ({ id, meetingId, body }) => ({
      url: `/v1/tenant/committees/${id}/meetings/${meetingId}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Committees', 'ComplianceConvivencia'],
  }),
  createCommitteeTraining: builder.mutation<
    Committee,
    { id: string; body: CreateCommitteeTrainingInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/trainings`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  createCommitteeInspection: builder.mutation<
    Committee,
    { id: string; body: CreateCommitteeInspectionInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/committees/${id}/inspections`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Committees'],
  }),
  updateCommitteeInspection: builder.mutation<
    Committee,
    {
      id: string;
      inspectionId: string;
      body: {
        status?: 'open' | 'closed';
        follow_up_date?: string | null;
        recommendations?: string | null;
      };
    }
  >({
    query: ({ id, inspectionId, body }) => ({
      url: `/v1/tenant/committees/${id}/inspections/${inspectionId}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Committees'],
  }),
  notifyCommittee: builder.mutation<
    { ok: boolean },
    { id: string; kind: 'nomination' | 'voting' }
  >({
    query: ({ id, kind }) => ({
      url: `/v1/tenant/committees/${id}/notify`,
      method: 'POST',
      body: { kind },
    }),
    invalidatesTags: ['Notifications'],
  }),
});
