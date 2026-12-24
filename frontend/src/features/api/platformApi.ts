import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { apiUrl, supabase } from '../../lib/supabase';
import type {
  ComplianceTemplate,
  ComplianceTemplateInput,
  ComplianceTemplateUpdateInput,
} from './tenantApi';

export interface Plan {
  code: string;
  name: string;
  description: string | null;
  standards_count: number;
  is_active: boolean;
}

export interface PlanPrice {
  id: string;
  plan_code: string;
  min_users: number;
  max_users: number | null;
  monthly_price_cop: string;
  annual_price_cop: string;
  is_active: boolean;
}

export interface PlanEligibility {
  id: string;
  plan_code: string;
  min_workers: number;
  max_workers: number | null;
  risk_levels: string[];
  standards_count: number;
  is_active: boolean;
}

export interface PlansResponse {
  plans: Plan[];
  prices: PlanPrice[];
  eligibility: PlanEligibility[];
}

export interface TenantListItem {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  status: string;
  risk_level: string;
  worker_count: number;
  created_at: string;
  plan_code: string | null;
  billing_status: string | null;
  billing_cycle: string | null;
  contracted_users: number | null;
  site_count: number;
  pesv_enabled: boolean;
}

export interface TenantListResponse {
  items: TenantListItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface TenantListArgs {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
}

export type RiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';
export type PlanCode = 'basic' | 'intermediate' | 'premium';
export type BillingCycle = 'monthly' | 'annual';
export type TenantStatus =
  | 'onboarding'
  | 'active'
  | 'suspended'
  | 'blocked'
  | 'archived';
export type TaxIdType = 'CC' | 'CE' | 'NIT' | 'PASSPORT' | 'OTHER';

export interface UpdateSubscriptionInput {
  plan_code?: PlanCode;
  contracted_users?: number;
  billing_cycle?: BillingCycle;
  status?: 'active' | 'blocked';
}

export interface UpdateTenantInput {
  status?: TenantStatus;
}

export interface CreateTenantInput {
  slug: string;
  legal_name: string;
  display_name: string;
  tax_id: string;
  tax_id_type?: TaxIdType;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  department?: string;
  country_code?: string;
  risk_level: RiskLevel;
  plan_code: PlanCode;
  contracted_users: number;
  billing_cycle?: BillingCycle;
  site: {
    code: string;
    name: string;
    address?: string;
    city?: string;
    department?: string;
    risk_level?: RiskLevel;
  };
  admin: {
    email: string;
    full_name: string;
    password: string;
  };
  activate?: boolean;
  enable_pesv?: boolean;
}

export interface TenantAdmin {
  user_id: string;
  email: string;
  full_name: string;
  status: string;
  is_owner: boolean;
  created_at: string;
}

export interface TenantAuditor {
  user_id: string;
  email: string;
  full_name: string;
  status: string;
  created_at: string;
}

export interface CreatedTenantResponse {
  tenant: {
    id: string;
    slug: string;
    legal_name: string;
    display_name: string;
    status: string;
    risk_level: string;
    worker_count: number;
    created_at: string;
  };
  subscription: {
    id: string;
    plan_code: string;
    status: string;
    contracted_users: number;
    billing_cycle: string;
    current_period_end: string | null;
    trial_ends_at: string | null;
  };
  site: {
    id: string;
    code: string;
    name: string;
    is_main: boolean;
    status: string;
  };
  admin: {
    user_id: string;
    membership_id: string;
    email: string;
    full_name: string;
    created: boolean;
  };
  public_url: string;
  login_url: string;
  local_public_path: string;
  local_login_path: string;
}

export const platformApi = createApi({
  reducerPath: 'platformApi',
  baseQuery: fetchBaseQuery({
    baseUrl: apiUrl,
    prepareHeaders: async (headers) => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        headers.set('authorization', `Bearer ${data.session.access_token}`);
      }
      return headers;
    },
  }),
  tagTypes: ['Tenants', 'Plans', 'ComplianceTemplates'],
  endpoints: (builder) => ({
    getTenants: builder.query<TenantListResponse, TenantListArgs | void>({
      query: (args) => ({
        url: '/v1/platform/tenants',
        params: args ?? {},
      }),
      providesTags: ['Tenants'],
    }),
    getPlans: builder.query<PlansResponse, void>({
      query: () => '/v1/platform/plans',
      providesTags: ['Plans'],
    }),
    createTenant: builder.mutation<
      CreatedTenantResponse,
      CreateTenantInput
    >({
      query: (body) => ({
        url: '/v1/platform/tenants',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Tenants'],
    }),
    getTenantAdmins: builder.query<{ items: TenantAdmin[] }, string>({
      query: (tenantId) => `/v1/platform/tenants/${tenantId}/admins`,
      providesTags: ['Tenants'],
    }),
    createTenantAdmin: builder.mutation<
      { user_id: string; membership_id: string; email: string; full_name: string; created: boolean },
      { tenantId: string; email: string; full_name: string; password: string }
    >({
      query: ({ tenantId, ...body }) => ({
        url: `/v1/platform/tenants/${tenantId}/admins`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Tenants'],
    }),
    getTenantAuditors: builder.query<{ items: TenantAuditor[] }, string>({
      query: (tenantId) => `/v1/platform/tenants/${tenantId}/auditors`,
      providesTags: ['Tenants'],
    }),
    createTenantAuditor: builder.mutation<
      { user_id: string; membership_id: string; email: string; full_name: string; created: boolean },
      { tenantId: string; email: string; full_name: string; password: string }
    >({
      query: ({ tenantId, ...body }) => ({
        url: `/v1/platform/tenants/${tenantId}/auditors`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Tenants'],
    }),
    setAdminPassword: builder.mutation<
      { email: string; message: string },
      { tenantId: string; email: string; password: string }
    >({
      query: ({ tenantId, email, password }) => ({
        url: `/v1/platform/tenants/${tenantId}/admins/password`,
        method: 'POST',
        body: { email, password },
      }),
      invalidatesTags: ['Tenants'],
    }),
    updateSubscription: builder.mutation<
      {
        subscription: {
          id: string;
          plan_code: string;
          status: string;
          contracted_users: number;
          billing_cycle: string;
          current_period_end: string | null;
          trial_ends_at: string | null;
        };
        license_usage: {
          contracted_users: number;
          active_employees: number;
          usage_pct: number;
          warning: boolean;
          over_limit: boolean;
          status: string;
        } | null;
      },
      { tenantId: string } & UpdateSubscriptionInput
    >({
      query: ({ tenantId, ...body }) => ({
        url: `/v1/platform/tenants/${tenantId}/subscription`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Tenants'],
    }),
    updateTenant: builder.mutation<
      {
        id: string;
        slug: string;
        legal_name: string;
        display_name: string;
        status: string;
        risk_level: string;
        worker_count: number;
        updated_at: string;
      },
      { tenantId: string } & UpdateTenantInput
    >({
      query: ({ tenantId, ...body }) => ({
        url: `/v1/platform/tenants/${tenantId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Tenants'],
    }),
    getTenantFeatures: builder.query<
      { items: Array<{ feature_code: string; enabled: boolean; enabled_at: string | null }> },
      string
    >({
      query: (tenantId) => `/v1/platform/tenants/${tenantId}/features`,
      providesTags: ['Tenants'],
    }),
    setTenantFeature: builder.mutation<
      { feature_code: string; enabled: boolean; enabled_at: string | null },
      { tenantId: string; feature: 'pesv'; enabled: boolean }
    >({
      query: ({ tenantId, feature, enabled }) => ({
        url: `/v1/platform/tenants/${tenantId}/features/${feature}`,
        method: 'PUT',
        body: { enabled },
      }),
      invalidatesTags: ['Tenants'],
    }),
    getComplianceTemplates: builder.query<
      { items: ComplianceTemplate[] },
      void
    >({
      query: () => '/v1/platform/compliance/templates',
      providesTags: ['ComplianceTemplates'],
    }),
    createComplianceTemplate: builder.mutation<
      ComplianceTemplate,
      ComplianceTemplateInput
    >({
      query: (body) => ({
        url: '/v1/platform/compliance/templates',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceTemplates'],
    }),
    updateComplianceTemplate: builder.mutation<
      ComplianceTemplate,
      { id: string; body: ComplianceTemplateUpdateInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/platform/compliance/templates/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['ComplianceTemplates'],
    }),
  }),
});

export const {
  useCreateTenantMutation,
  useGetPlansQuery,
  useGetTenantsQuery,
  useGetTenantAdminsQuery,
  useCreateTenantAdminMutation,
  useGetTenantAuditorsQuery,
  useCreateTenantAuditorMutation,
  useSetAdminPasswordMutation,
  useUpdateSubscriptionMutation,
  useUpdateTenantMutation,
  useGetTenantFeaturesQuery,
  useSetTenantFeatureMutation,
  useGetComplianceTemplatesQuery,
  useCreateComplianceTemplateMutation,
  useUpdateComplianceTemplateMutation,
} = platformApi;
