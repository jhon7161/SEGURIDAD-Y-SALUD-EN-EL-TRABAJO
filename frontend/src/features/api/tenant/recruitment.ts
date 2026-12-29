import type { TenantBuilder } from './base';
import type {
  Application,
  CandidateReferenceInput,
  CreateSelectionInterviewInput,
  CreateSelectionStageInput,
  DiscAnswer,
  DiscAssessment,
  DiscAssessmentResponse,
  InterpretDiscInput,
  RecruitmentMetricsResponse,
  Requisition,
  SelectionInterview,
  SelectionStage,
  UpdateSelectionInterviewInput,
  UpdateSelectionStageInput,
  Vacancy,
} from './types/recruitment';

export const recruitmentEndpoints = (builder: TenantBuilder) => ({
  getRequisitions: builder.query<{ items: Requisition[] }, void>({
    query: () => '/v1/tenant/recruitment/requisitions',
    providesTags: ['Requisitions'],
  }),
  createRequisition: builder.mutation<
    { id: string },
    {
      title: string;
      site_id: string;
      area_id: string;
      position_id: string;
      job_profile_id?: string | null;
      description?: string | null;
      positions_requested: number;
      need_type: string;
      requested_date?: string | null;
      salary_min?: number | null;
      salary_max?: number | null;
      justification?: string | null;
    }
  >({
    query: (body) => ({ url: '/v1/tenant/recruitment/requisitions', method: 'POST', body }),
    invalidatesTags: ['Requisitions', 'PlantNeeds'],
  }),
  updateRequisition: builder.mutation<{ id: string }, { id: string } & Record<string, unknown>>({
    query: ({ id, ...body }) => ({ url: `/v1/tenant/recruitment/requisitions/${id}`, method: 'PATCH', body }),
    invalidatesTags: ['Requisitions'],
  }),
  approveRequisition: builder.mutation<{ id: string; status: string; vacancy_id?: string | null }, string>({
    query: (id) => ({ url: `/v1/tenant/recruitment/requisitions/${id}/approve`, method: 'POST' }),
    invalidatesTags: ['Requisitions', 'Vacancies'],
  }),
  rejectRequisition: builder.mutation<{ id: string; status: string }, string>({
    query: (id) => ({ url: `/v1/tenant/recruitment/requisitions/${id}/reject`, method: 'POST' }),
    invalidatesTags: ['Requisitions'],
  }),
  getVacancies: builder.query<{ items: Vacancy[] }, void>({
    query: () => '/v1/tenant/recruitment/vacancies',
    providesTags: ['Vacancies'],
  }),
  createVacancy: builder.mutation<{ id: string }, Record<string, unknown>>({
    query: (body) => ({ url: '/v1/tenant/recruitment/vacancies', method: 'POST', body }),
    invalidatesTags: ['Vacancies'],
  }),
  publishVacancy: builder.mutation<{ id: string; status: string }, string>({
    query: (id) => ({ url: `/v1/tenant/recruitment/vacancies/${id}/publish`, method: 'POST' }),
    invalidatesTags: ['Vacancies'],
  }),
  unpublishVacancy: builder.mutation<{ id: string; status: string }, string>({
    query: (id) => ({ url: `/v1/tenant/recruitment/vacancies/${id}/unpublish`, method: 'POST' }),
    invalidatesTags: ['Vacancies'],
  }),
  getApplications: builder.query<{ items: Application[] }, { vacancy_id?: string } | void>({
    query: (args) => ({ url: '/v1/tenant/recruitment/applications', params: args ?? {} }),
    providesTags: ['Applications'],
  }),
  getRecruitmentMetrics: builder.query<
    RecruitmentMetricsResponse,
    { from?: string; to?: string; month?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/recruitment/metrics',
      params: args ?? {},
    }),
    providesTags: ['Applications', 'Interviews'],
  }),
  getApplicationStages: builder.query<
    { items: SelectionStage[] },
    string
  >({
    query: (applicationId) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/stages`,
    }),
    providesTags: ['SelectionStages', 'Applications'],
  }),
  addStage: builder.mutation<
    { id: string },
    { applicationId: string } & CreateSelectionStageInput
  >({
    query: ({ applicationId, ...body }) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Applications', 'SelectionStages', 'Interviews'],
  }),
  updateSelectionStage: builder.mutation<
    { id: string },
    { id: string; body: UpdateSelectionStageInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/recruitment/selection-stages/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Applications', 'SelectionStages'],
  }),
  getDiscAssessment: builder.query<DiscAssessmentResponse, string>({
    query: (applicationId) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/disc`,
    }),
    providesTags: ['DiscAssessment', 'SelectionStages'],
  }),
  submitDiscAssessment: builder.mutation<
    DiscAssessment,
    { applicationId: string; answers: DiscAnswer[] }
  >({
    query: ({ applicationId, answers }) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/disc`,
      method: 'POST',
      body: { answers },
    }),
    invalidatesTags: ['DiscAssessment', 'SelectionStages', 'Applications'],
  }),
  interpretDiscAssessment: builder.mutation<
    DiscAssessment,
    { applicationId: string; body: InterpretDiscInput }
  >({
    query: ({ applicationId, body }) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/disc/interpretation`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['DiscAssessment', 'SelectionStages', 'Applications'],
  }),
  decideApplication: builder.mutation<{ ok: boolean; status: string }, { applicationId: string; decision: string; reason?: string | null }>({
    query: ({ applicationId, ...body }) => ({ url: `/v1/tenant/recruitment/applications/${applicationId}/decide`, method: 'POST', body }),
    invalidatesTags: ['Applications', 'Interviews'],
  }),
  getSelectionInterviews: builder.query<
    { items: SelectionInterview[] },
    {
      application_id?: string;
      status?: string;
      from?: string;
      to?: string;
      upcoming?: boolean;
      search?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/recruitment/interviews',
      params: args
        ? {
            ...args,
            upcoming:
              args.upcoming === undefined ? undefined : String(args.upcoming),
          }
        : undefined,
    }),
    providesTags: ['Interviews', 'Applications'],
  }),
  createSelectionInterview: builder.mutation<
    { id: string },
    { applicationId: string; body: CreateSelectionInterviewInput }
  >({
    query: ({ applicationId, body }) => ({
      url: `/v1/tenant/recruitment/applications/${applicationId}/interviews`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Interviews', 'Applications'],
  }),
  updateSelectionInterview: builder.mutation<
    { id: string },
    { id: string; body: UpdateSelectionInterviewInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/recruitment/interviews/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Interviews', 'Applications'],
  }),
  deleteSelectionInterview: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/recruitment/interviews/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Interviews', 'Applications'],
  }),
  hireApplication: builder.mutation<
    { ok: boolean; employee_id: string; contract_id: string },
    {
      applicationId: string;
      employee_id?: string | null;
      employee?: {
        site_id: string;
        area_id?: string | null;
        position_id?: string | null;
        job_profile_id?: string | null;
        document_type: string;
        document_number: string;
        first_name: string;
        last_name?: string | null;
        email?: string | null;
        phone?: string | null;
        hire_date?: string | null;
      };
      contract_type: string;
      contract_file_path: string;
      start_date: string;
      end_date?: string | null;
      salary?: number | null;
    }
  >({
    query: ({ applicationId, ...body }) => ({ url: `/v1/tenant/recruitment/applications/${applicationId}/hire`, method: 'POST', body }),
    invalidatesTags: ['Applications', 'Employees', 'Compliance'],
  }),
  getResumeUrl: builder.query<{ signed_url: string; expires_in: number }, string>({
    query: (applicationId) => `/v1/tenant/recruitment/applications/${applicationId}/resume-url`,
  }),
  getPublicVacancies: builder.query<{ items: Record<string, unknown>[] }, string>({
    query: (slug) => `/v1/public/tenants/${slug}/vacancies`,
    providesTags: [],
  }),
  applyToVacancy: builder.mutation<
    { id: string },
    {
      slug: string;
      vacancySlug: string;
      full_name?: string;
      document_type: string;
      document_number: string;
      first_name: string;
      last_name: string;
      email: string;
      phone?: string | null;
      resume_path?: string | null;
      references?: CandidateReferenceInput[];
    }
  >({
    query: ({ slug, vacancySlug, ...body }) => ({
      url: `/v1/public/tenants/${slug}/vacancies/${vacancySlug}/apply`,
      method: 'POST',
      body,
    }),
  }),
  uploadResume: builder.mutation<{ path: string; signed_url: string; token: string }, { slug: string }>({
    query: ({ slug }) => ({
      url: `/v1/public/tenants/${slug}/upload-resume`,
      method: 'POST',
      body: {},
    }),
  }),
});
