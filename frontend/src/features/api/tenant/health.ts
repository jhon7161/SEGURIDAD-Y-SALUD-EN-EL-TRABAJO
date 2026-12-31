import type { TenantBuilder } from './base';
import type {
  EmoExam,
  EmoPerson,
  EmoRecommendation,
  JobRelocation,
  MedicalAccessLogEntry,
  RelocationContext,
  WorkerOccupationalHealth,
} from './types/health';

export const healthEndpoints = (builder: TenantBuilder) => ({
  getEmoPeople: builder.query<
    { items: EmoPerson[]; total: number },
    { search: string; limit?: number }
  >({
    query: ({ search, limit }) => ({
      url: '/v1/tenant/sst/occupational-exams/people',
      params: { search, limit },
    }),
  }),
  getEmoExams: builder.query<
    { items: EmoExam[]; access?: string },
    {
      employee_id?: string;
      status?: string;
      employee_search?: string;
      exam_type?: string;
      concept?: string;
      pending?: string;
      with_restrictions?: string;
      with_recommendations?: string;
      track_access?: string;
    } | void
  >({
    query: (args) => ({ url: '/v1/tenant/sst/occupational-exams', params: args ?? {} }),
    providesTags: ['EmoExams'],
  }),
  createEmoExam: builder.mutation<{ id: string }, Record<string, unknown>>({
    query: (body) => ({
      url: '/v1/tenant/sst/occupational-exams',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmoExams', 'Compliance', 'EmployeeProfile', 'Onboarding', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
  updateEmoExam: builder.mutation<{ id: string }, { id: string } & Record<string, unknown>>({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/occupational-exams/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmoExams', 'Compliance', 'EmployeeProfile', 'Onboarding', 'SstSelfAssessment', 'StandardWorkspace'],
  }),
  notifyUpcomingEmoExams: builder.mutation<
    { total: number; notified: number },
    { days?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/occupational-exams/notify-upcoming',
      method: 'POST',
      params: args ?? {},
    }),
    invalidatesTags: ['Notifications'],
  }),
  getEmoRecommendations: builder.query<
    { items: EmoRecommendation[]; access?: string },
    {
      employee_id?: string;
      exam_id?: string;
      kind?: string;
      status?: string;
      track_access?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/occupational-recommendations',
      params: args ?? {},
    }),
    providesTags: ['EmoRecommendations'],
  }),
  getWorkerOccupationalHealth: builder.query<
    WorkerOccupationalHealth,
    {
      employeeId: string;
      year?: number;
      view?: 'summary' | 'year' | 'history' | 'current' | 'upcoming';
      page?: number;
      pageSize?: number;
    }
  >({
    query: ({ employeeId, year, view, page, pageSize }) => ({
      url: `/v1/tenant/sst/workers/${employeeId}/occupational-health`,
      params: {
        ...(year ? { year } : {}),
        ...(view ? { view } : {}),
        ...(page ? { page } : {}),
        ...(pageSize ? { pageSize } : {}),
      },
    }),
    providesTags: ['EmoExams', 'EmoRecommendations', 'SstManagement', 'RiskMatrix'],
  }),
  getMedicalAccessLog: builder.query<
    { items: MedicalAccessLogEntry[] },
    { limit?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/medical-access-log',
      params: args ?? {},
    }),
    providesTags: ['EmoExams'],
  }),
  createEmoRecommendation: builder.mutation<{ id: string }, Record<string, unknown>>({
    query: (body) => ({
      url: '/v1/tenant/sst/occupational-recommendations',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmoRecommendations', 'Compliance'],
  }),
  updateEmoRecommendation: builder.mutation<
    { id: string },
    { id: string } & Record<string, unknown>
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/occupational-recommendations/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmoRecommendations', 'Compliance'],
  }),
  getRelocations: builder.query<
    { items: JobRelocation[] },
    { status?: string; employee_id?: string; search?: string } | void
  >({
    query: (args) => ({ url: '/v1/tenant/relocations', params: args ?? {} }),
    providesTags: ['Relocations'],
  }),
  getRelocationContext: builder.query<
    RelocationContext,
    {
      employee_id: string;
      destination_site_id?: string;
      destination_area_id?: string;
      destination_position_id?: string;
    }
  >({
    query: (args) => ({
      url: '/v1/tenant/relocations/context',
      params: args,
    }),
    providesTags: ['Relocations'],
  }),
  createRelocation: builder.mutation<
    { id: string },
    {
      employee_id: string;
      destination_site_id: string;
      destination_area_id: string;
      destination_position_id: string;
      reason: string;
      effective_date?: string | null;
      compatibility_confirmed?: boolean;
      compatibility_notes?: string | null;
      document_path?: string | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/relocations',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Relocations'],
  }),
  applyRelocation: builder.mutation<{ id: string; status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/relocations/${id}/apply`,
      method: 'POST',
    }),
    invalidatesTags: ['Relocations', 'Employees'],
  }),
  cancelRelocation: builder.mutation<{ id: string; status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/relocations/${id}/cancel`,
      method: 'POST',
    }),
    invalidatesTags: ['Relocations'],
  }),
});
