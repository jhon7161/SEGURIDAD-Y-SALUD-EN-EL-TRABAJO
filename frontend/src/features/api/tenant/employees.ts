import type { TenantBuilder } from './base';
import type {
  CreateTenantEmployeeInput,
  EmployeeAccountCredentials,
  EmployeePasswordReset,
  TenantEmployee,
  TenantEmployeesResponse,
  TenantUser,
  UpdateTenantEmployeeInput,
} from './types/employees';
import type {
  CreateEmployeeRequestInput,
  CreateSociodemographicFieldInput,
  CreateStabilityCaseInput,
  EmployeeProfileResponse,
  EmployeeRequestsResponse,
  EmployeeSizeRow,
  ListEmployeeRequestsArgs,
  NotificationsResponse,
  OnboardingDetailResponse,
  OnboardingEmployeeStatus,
  OnboardingResponse,
  RegisterEmployeeDocumentInput,
  ReviewEmployeeRequestInput,
  SociodemographicField,
  SociodemographicListResponse,
  SociodemographicProfile,
  StabilityCase,
  StabilityListResponse,
  StabilityType,
  TeamHistoryEmployee,
  TeamHistoryResponse,
  TenantEmployeeRequest,
  UpdateSociodemographicProfileInput,
  UpdateStabilityCaseInput,
} from './types/personnel';
import type {
  CreateJobProfileInput,
  CreateRoleInput,
  JobProfile,
  TenantPermission,
  TenantRole,
  UpdateJobProfileInput,
  UpdateRoleInput,
} from './types/staffing';

export const employeesEndpoints = (builder: TenantBuilder) => ({
  getTenantUsers: builder.query<{ items: TenantUser[] }, void>({
    query: () => '/v1/tenant/users',
    providesTags: ['TenantUsers'],
  }),
  createTenantUser: builder.mutation<
    { membership_id: string; user_id: string; email: string; full_name: string },
    {
      email: string;
      full_name: string;
      password: string;
      role_id: string;
      site_id?: string | null;
      employee_id?: string | null;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/users',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['TenantUsers', 'Employees'],
  }),
  setTenantUserPassword: builder.mutation<
    { membership_id: string; email: string },
    { membershipId: string; password: string }
  >({
    query: ({ membershipId, password }) => ({
      url: `/v1/tenant/users/${membershipId}/password`,
      method: 'POST',
      body: { password },
    }),
    invalidatesTags: ['TenantUsers'],
  }),
  getRoles: builder.query<TenantRole[], void>({
    query: () => '/v1/tenant/roles',
    providesTags: ['TenantRoles'],
  }),
  getRolePermissions: builder.query<TenantPermission[], void>({
    query: () => '/v1/tenant/roles/permissions',
    providesTags: ['TenantPermissions'],
  }),
  createRole: builder.mutation<TenantRole, CreateRoleInput>({
    query: (body) => ({
      url: '/v1/tenant/roles',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['TenantRoles'],
  }),
  updateRole: builder.mutation<
    TenantRole,
    { id: string; body: UpdateRoleInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/roles/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['TenantRoles'],
  }),
  deleteRole: builder.mutation<{ id: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/roles/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['TenantRoles'],
  }),
  getJobProfiles: builder.query<JobProfile[], void>({
    query: () => '/v1/tenant/job-profiles',
    providesTags: ['JobProfiles'],
  }),
  getJobProfile: builder.query<JobProfile, string>({
    query: (id) => `/v1/tenant/job-profiles/${id}`,
    providesTags: ['JobProfiles'],
  }),
  createJobProfile: builder.mutation<JobProfile, CreateJobProfileInput>({
    query: (body) => ({
      url: '/v1/tenant/job-profiles',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['JobProfiles', 'Employees', 'EmployeeProfile'],
  }),
  updateJobProfile: builder.mutation<
    JobProfile,
    { id: string; body: UpdateJobProfileInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/job-profiles/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['JobProfiles', 'Employees', 'EmployeeProfile'],
  }),
  deleteJobProfile: builder.mutation<void, string>({
    query: (id) => ({
      url: `/v1/tenant/job-profiles/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['JobProfiles', 'Employees'],
  }),
  getEmployees: builder.query<
    TenantEmployeesResponse,
    { search?: string; site_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees',
      params: args ?? undefined,
    }),
    providesTags: ['Employees'],
  }),
  getTeamEmployees: builder.query<
    { items: TeamHistoryEmployee[] },
    { search?: string; area_id?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees/team',
      params: args ?? undefined,
    }),
    providesTags: ['Employees'],
  }),
  getEmployeeMonthlyHistory: builder.query<
    TeamHistoryResponse,
    { employeeId: string; months: string[] }
  >({
    query: ({ employeeId, months }) => ({
      url: `/v1/tenant/employees/${employeeId}/monthly-history`,
      params: { months: months.join(',') },
    }),
    providesTags: ['EmployeeProfile'],
  }),
  createEmployee: builder.mutation<
    TenantEmployee,
    CreateTenantEmployeeInput
  >({
    query: (body) => ({
      url: '/v1/tenant/employees',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Employees', 'JobProfiles', 'EmployeeProfile'],
  }),
  updateEmployee: builder.mutation<
    TenantEmployee,
    { id: string; body: UpdateTenantEmployeeInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employees/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Employees', 'JobProfiles', 'EmployeeProfile'],
  }),
  updateMyEmployeePhoto: builder.mutation<
    { photo_path: string; photo_file_name: string },
    { storage_path: string; file_name: string }
  >({
    query: (body) => ({
      url: '/v1/tenant/employees/me/photo',
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['EmployeeProfile'],
  }),
  getTerminationReview: builder.query<
    { shifts: number | null; medical: { exam: string | null; restrictions: number } | null },
    { id: string; date: string }
  >({
    query: ({ id, date }) => ({
      url: `/v1/tenant/employees/${id}/termination-review`,
      params: { date },
    }),
    keepUnusedDataFor: 0,
    providesTags: ['Employees', 'Shifts', 'EmoExams', 'EmoRecommendations'],
  }),
  terminateEmployee: builder.mutation<
    TenantEmployee,
    {
      id: string;
      body: {
        termination_date: string;
        termination_reason: string;
        notes?: string | null;
      };
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employees/${id}/terminate`,
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'Employees',
      'EmployeeProfile',
      'EppOverview',
      'EppReturns',
      'EppDeliveries',
      'EmoExams',
      'EmoRecommendations',
      'SstEcosystem',
      'Compliance',
      'Affiliations',
      'SstSelfAssessment',
      'StandardWorkspace',
      'Onboarding',
      'Shifts',
    ],
  }),
  rehireEmployee: builder.mutation<
    {
      employee_id: string;
      contract_id: string;
      user_id: string | null;
      membership_reactivated: boolean;
    },
    {
      id: string;
      body: {
        site_id: string;
        area_id?: string | null;
        position_id: string;
        job_profile_id?: string | null;
        coordinator_employee_id?: string | null;
        contract_type: string;
        contract_number?: string | null;
        start_date: string;
        end_date?: string | null;
        salary?: number | null;
        contract_file_path: string;
        contract_file_name?: string | null;
        notes?: string | null;
      };
    }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employees/${id}/rehire`,
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'Employees',
      'EmployeeProfile',
      'EppOverview',
      'EppReturns',
      'EppDeliveries',
      'EmoExams',
      'EmoRecommendations',
      'SstEcosystem',
      'Compliance',
      'JobProfiles',
      'Affiliations',
      'SstSelfAssessment',
      'StandardWorkspace',
      'Onboarding',
      'Shifts',
    ],
  }),
  createEmployeeAccount: builder.mutation<
    EmployeeAccountCredentials,
    { id: string; password: string }
  >({
    query: ({ id, password }) => ({
      url: `/v1/tenant/employees/${id}/create-account`,
      method: 'POST',
      body: { password },
    }),
    invalidatesTags: ['Employees', 'EmployeeProfile', 'JobProfiles'],
  }),
  resetEmployeePassword: builder.mutation<
    EmployeePasswordReset,
    { id: string; password: string }
  >({
    query: ({ id, password }) => ({
      url: `/v1/tenant/employees/${id}/reset-password`,
      method: 'POST',
      body: { password },
    }),
    invalidatesTags: ['Employees'],
  }),
  getMyEmployeeProfile: builder.query<EmployeeProfileResponse, void>({
    query: () => '/v1/tenant/employees/me/profile',
    providesTags: ['EmployeeProfile'],
  }),
  getMyPhoto: builder.query<
    {
      photo_path: string | null;
      photo_file_name: string | null;
      photo_url: string | null;
    },
    void
  >({
    query: () => '/v1/tenant/employees/me/photo',
    providesTags: ['EmployeeProfile'],
  }),
  getEmployeeProfile: builder.query<EmployeeProfileResponse, string>({
    query: (id) => `/v1/tenant/employees/${id}/profile`,
    providesTags: ['EmployeeProfile'],
  }),
  getOnboarding: builder.query<
    OnboardingResponse,
    {
      search?: string;
      site_id?: string;
      area_id?: string;
      status?: OnboardingEmployeeStatus;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/onboarding',
      params: args ?? {},
    }),
    providesTags: ['Onboarding', 'Employees'],
  }),
  getEmployeeOnboarding: builder.query<OnboardingDetailResponse, string>({
    query: (id) => `/v1/tenant/onboarding/${id}`,
    providesTags: ['Onboarding', 'EmployeeProfile'],
  }),
  registerMyDocument: builder.mutation<
    { id: string; requirement_id: string; storage_path: string },
    RegisterEmployeeDocumentInput
  >({
    query: (body) => ({
      url: '/v1/tenant/employees/me/documents',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmployeeProfile', 'Employees', 'JobProfiles'],
  }),
  registerEmployeeDocument: builder.mutation<
    { id: string; requirement_id: string; storage_path: string },
    { id: string; body: RegisterEmployeeDocumentInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employees/${id}/documents`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['EmployeeProfile', 'Employees', 'JobProfiles'],
  }),
  getSociodemographicProfiles: builder.query<
    SociodemographicListResponse,
    {
      search?: string;
      site_id?: string;
      area_id?: string;
      position_id?: string;
      gender?: string;
      completion?: 'all' | 'complete' | 'pending';
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees/sociodemographic',
      params: args ?? undefined,
    }),
    providesTags: ['Sociodemographic', 'Employees'],
  }),
  getMySociodemographic: builder.query<SociodemographicProfile, void>({
    query: () => '/v1/tenant/employees/me/sociodemographic',
    providesTags: ['Sociodemographic', 'EmployeeProfile'],
  }),
  updateMySociodemographic: builder.mutation<
    SociodemographicProfile,
    UpdateSociodemographicProfileInput
  >({
    query: (body) => ({
      url: '/v1/tenant/employees/me/sociodemographic',
      method: 'PUT',
      body,
    }),
    invalidatesTags: [
      'Sociodemographic',
      'Stability',
      'EmployeeProfile',
      'Employees',
    ],
  }),
  updateEmployeeSociodemographic: builder.mutation<
    SociodemographicProfile,
    { employeeId: string; body: UpdateSociodemographicProfileInput }
  >({
    query: ({ employeeId, body }) => ({
      url: `/v1/tenant/employees/${employeeId}/sociodemographic`,
      method: 'PUT',
      body,
    }),
    invalidatesTags: [
      'Sociodemographic',
      'Stability',
      'EmployeeProfile',
      'Employees',
    ],
  }),
  getSociodemographicFields: builder.query<
    { items: SociodemographicField[] },
    void
  >({
    query: () => '/v1/tenant/employees/sociodemographic-fields',
    providesTags: ['Sociodemographic'],
  }),
  createSociodemographicField: builder.mutation<
    { id: string },
    CreateSociodemographicFieldInput
  >({
    query: (body) => ({
      url: '/v1/tenant/employees/sociodemographic-fields',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
  }),
  updateSociodemographicField: builder.mutation<
    { id: string },
    { id: string; body: Partial<CreateSociodemographicFieldInput> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employees/sociodemographic-fields/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
  }),
  deleteSociodemographicField: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/employees/sociodemographic-fields/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
  }),
  getEmployeeSizes: builder.query<
    { items: EmployeeSizeRow[] },
    {
      search?: string;
      site_id?: string;
      area_id?: string;
      position_id?: string;
      gender?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees/sizes',
      params: args ?? undefined,
    }),
    providesTags: ['Sociodemographic', 'Employees'],
  }),
  getStabilityTypes: builder.query<{ items: StabilityType[] }, void>({
    query: () => '/v1/tenant/stability-types',
    providesTags: ['Stability'],
  }),
  getStabilityCases: builder.query<
    StabilityListResponse,
    {
      status?: string;
      case_type?: string;
      employee_id?: string;
      site_id?: string;
      search?: string;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/stability-cases',
      params: args ?? undefined,
    }),
    providesTags: ['Stability'],
  }),
  getMyStabilityCases: builder.query<{ items: StabilityCase[] }, void>({
    query: () => '/v1/tenant/stability-cases/mine',
    providesTags: ['Stability'],
  }),
  createStabilityCase: builder.mutation<
    { id: string },
    CreateStabilityCaseInput
  >({
    query: (body) => ({
      url: '/v1/tenant/stability-cases',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Stability', 'EmployeeProfile'],
  }),
  createMyStabilityCase: builder.mutation<
    { id: string },
    CreateStabilityCaseInput
  >({
    query: (body) => ({
      url: '/v1/tenant/stability-cases/mine',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Stability', 'EmployeeProfile'],
  }),
  updateStabilityCase: builder.mutation<
    { id: string },
    { id: string; body: UpdateStabilityCaseInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/stability-cases/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Stability', 'EmployeeProfile'],
  }),
  updateMyStabilityCase: builder.mutation<
    { id: string },
    { id: string; body: UpdateStabilityCaseInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/stability-cases/mine/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Stability', 'EmployeeProfile'],
  }),
  deleteStabilityCase: builder.mutation<{ ok: boolean }, string>({
    query: (id) => ({
      url: `/v1/tenant/stability-cases/${id}`,
      method: 'DELETE',
    }),
    invalidatesTags: ['Stability', 'EmployeeProfile'],
  }),
  getMyEmployeeRequests: builder.query<
    EmployeeRequestsResponse,
    ListEmployeeRequestsArgs | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employee-requests/mine',
      params: args ?? undefined,
    }),
    providesTags: ['EmployeeRequests'],
  }),
  getEmployeeRequestInbox: builder.query<
    EmployeeRequestsResponse,
    ListEmployeeRequestsArgs | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employee-requests/inbox',
      params: args ?? undefined,
    }),
    providesTags: ['EmployeeRequestInbox'],
  }),
  createEmployeeRequest: builder.mutation<
    TenantEmployeeRequest,
    CreateEmployeeRequestInput
  >({
    query: (body) => ({
      url: '/v1/tenant/employee-requests',
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'EmployeeRequests',
      'EmployeeRequestInbox',
      'Notifications',
    ],
  }),
  reviewEmployeeRequest: builder.mutation<
    TenantEmployeeRequest,
    { id: string; body: ReviewEmployeeRequestInput }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/employee-requests/${id}/review`,
      method: 'POST',
      body,
    }),
    invalidatesTags: [
      'EmployeeRequestInbox',
      'EmployeeRequests',
      'Notifications',
      'Shifts',
    ],
  }),
  getNotifications: builder.query<NotificationsResponse, void>({
    query: () => '/v1/tenant/notifications?limit=40',
    providesTags: ['Notifications'],
  }),
  markNotificationRead: builder.mutation<void, string>({
    query: (id) => ({
      url: `/v1/tenant/notifications/${id}/read`,
      method: 'POST',
    }),
    invalidatesTags: ['Notifications'],
  }),
  markAllNotificationsRead: builder.mutation<{ updated: number }, void>({
    query: () => ({
      url: '/v1/tenant/notifications/read-all',
      method: 'POST',
    }),
    invalidatesTags: ['Notifications'],
  }),
});
