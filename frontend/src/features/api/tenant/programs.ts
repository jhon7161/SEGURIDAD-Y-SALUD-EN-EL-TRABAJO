import type { TenantBuilder } from './base';
import type {
  SstCampaignResponse,
  SstCourseEvidenceInput,
  SstCourseReviewInput,
  SstCourseRosterResponse,
  SstCourseStatus,
} from './types/programs';
import type {
  ComplianceItem,
  InductionAttemptResult,
  InductionCertificate,
  InductionCourse,
  InductionKind,
  InductionQuestion,
  MyInductionCourse,
  SstCommunicationChannel,
  SstCommunicationChannelKind,
  SstCommunicationReport,
  SstCommunicationReportStatus,
} from './types/recruitment';

export const programsEndpoints = (builder: TenantBuilder) => ({
  getCompliance: builder.query<
    { items: ComplianceItem[] },
    { employee_id?: string; status?: string } | void
  >({
    query: (args) => ({ url: '/v1/tenant/compliance', params: args ?? {} }),
    providesTags: ['Compliance'],
  }),
  createCompliance: builder.mutation<
    { id: string },
    {
      employee_id: string;
      contract_id?: string | null;
      document_type: string;
      responsible_area?: string;
      is_required?: boolean;
      title: string;
      file_path?: string | null;
      issued_at?: string | null;
      expires_at?: string | null;
      notes?: string | null;
    }
  >({
    query: (body) => ({ url: '/v1/tenant/compliance', method: 'POST', body }),
    invalidatesTags: ['Compliance'],
  }),
  updateCompliance: builder.mutation<
    { id: string },
    { id: string } & Record<string, unknown>
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/compliance/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Compliance'],
  }),
  uploadOwnCompliance: builder.mutation<
    { id: string },
    { id: string; file_path: string; issued_at?: string | null }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/compliance/${id}/self-upload`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Compliance'],
  }),
  unlockCompliance: builder.mutation<
    { id: string; expires_at: string; unlock_count: number },
    {
      id: string;
      expires_at: string;
      notes?: string | null;
      commitment_file_path?: string | null;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/compliance/${id}/unlock`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Compliance'],
  }),
  getInductionCourses: builder.query<{ items: InductionCourse[] }, void>({
    query: () => ({ url: '/v1/tenant/induction/courses' }),
    providesTags: ['Induction'],
  }),
  getInductionCertificates: builder.query<
    { items: InductionCertificate[] },
    { kind?: InductionKind; course_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/induction/certificates',
      params: args ?? {},
    }),
    providesTags: ['Induction'],
  }),
  createInductionCourse: builder.mutation<
    { id: string },
    Omit<InductionCourse, 'id' | 'attempts_count' | 'certificates_count'> & {
      material_path?: string | null;
      material_file_name?: string | null;
      questions: InductionQuestion[];
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/induction/courses',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Induction'],
  }),
  updateInductionCourse: builder.mutation<
    { id: string },
    { id: string } & Partial<InductionCourse>
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/induction/courses/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Induction'],
  }),
  deleteInductionCourse: builder.mutation<void, string>({
    query: (id) => ({
      url: `/v1/tenant/induction/courses/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Induction'],
  }),
  getMyInductionCourses: builder.query<
    { items: MyInductionCourse[] },
    void
  >({
    query: () => ({ url: '/v1/tenant/induction/my-courses' }),
    providesTags: ['Induction'],
  }),
  submitInductionAttempt: builder.mutation<
    InductionAttemptResult,
    {
      courseId: string;
      answers: Array<{ question_id: string; selected_index: number }>;
    }
  >({
    query: ({ courseId, answers }) => ({
      url: `/v1/tenant/induction/my-courses/${courseId}/attempts`,
      method: 'POST',
      body: { answers },
    }),
    invalidatesTags: ['Induction', 'Compliance', 'EmployeeProfile', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  getMyInductionCertificates: builder.query<
    { items: InductionCertificate[] },
    void
  >({
    query: () => ({ url: '/v1/tenant/induction/my-certificates' }),
    providesTags: ['Induction'],
  }),
  getSstCourseRoster: builder.query<
    SstCourseRosterResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/courses',
      params: args ?? {},
    }),
    providesTags: ['SstCourses'],
  }),
  getMySstCourses: builder.query<
    SstCourseRosterResponse,
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/courses/mine',
      params: args ?? {},
    }),
    providesTags: ['SstCourses'],
  }),
  registerSstCourseEvidence: builder.mutation<
    { id: string },
    SstCourseEvidenceInput
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/courses/evidence',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCourses', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  registerMySstCourseEvidence: builder.mutation<
    { id: string },
    Omit<SstCourseEvidenceInput, 'employee_id'>
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/courses/mine/evidence',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCourses', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  reviewSstCourseEvidence: builder.mutation<
    { id: string; status: SstCourseStatus },
    { id: string } & SstCourseReviewInput
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/courses/${id}/review`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCourses', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  getSstCampaign: builder.query<
    SstCampaignResponse,
    { year?: number; month?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/campaign',
      params: args ?? {},
    }),
    providesTags: ['SstCampaign'],
  }),
  completeSstMission: builder.mutation<
    { id: string; status: string },
    {
      id: string;
      year?: number;
      month?: number;
      notes?: string | null;
      evidence_path?: string | null;
      evidence_name?: string | null;
      checklist?: Array<{
        key: string;
        label: string;
        completed: boolean;
      }>;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/campaign/missions/${id}/complete`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCampaign'],
  }),
  skipSstMission: builder.mutation<
    { id: string; status: string },
    { id: string; reason?: string | null }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/campaign/missions/${id}/skip`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCampaign'],
  }),
  getSstCommunicationChannels: builder.query<
    { items: SstCommunicationChannel[] },
    void
  >({
    query: () => ({ url: '/v1/tenant/sst/communication/channels' }),
    providesTags: ['SstCommunication'],
  }),
  createSstCommunicationChannel: builder.mutation<
    SstCommunicationChannel,
    {
      kind: SstCommunicationChannelKind;
      label: string;
      value: string;
      description?: string | null;
      sort_order?: number;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/communication/channels',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCommunication', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  updateSstCommunicationChannel: builder.mutation<
    SstCommunicationChannel,
    {
      id: string;
      kind?: SstCommunicationChannelKind;
      label?: string;
      value?: string;
      description?: string | null;
      sort_order?: number;
      is_active?: boolean;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/communication/channels/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstCommunication', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  deleteSstCommunicationChannel: builder.mutation<
    { ok: boolean },
    string
  >({
    query: (id) => ({
      url: `/v1/tenant/sst/communication/channels/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['SstCommunication', 'StandardWorkspace', 'SstEcosystem', 'SstSelfAssessment', 'SstStandards'],
  }),
  getMySstCommunicationReports: builder.query<
    { items: SstCommunicationReport[] },
    void
  >({
    query: () => ({ url: '/v1/tenant/sst/communication/my-reports' }),
    providesTags: ['SstCommunication'],
  }),
  createSstCommunicationReport: builder.mutation<
    SstCommunicationReport,
    {
      channel_id?: string | null;
      subject: string;
      description: string;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/sst/communication/reports',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['SstCommunication'],
  }),
  getSstCommunicationReports: builder.query<
    { items: SstCommunicationReport[] },
    { status?: SstCommunicationReportStatus } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/sst/communication/reports',
      params: args ?? {},
    }),
    providesTags: ['SstCommunication'],
  }),
  updateSstCommunicationReport: builder.mutation<
    SstCommunicationReport,
    {
      id: string;
      status?: SstCommunicationReportStatus;
      response?: string | null;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/sst/communication/reports/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['SstCommunication'],
  }),
});
