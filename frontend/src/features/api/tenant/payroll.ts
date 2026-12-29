import type { TenantBuilder } from './base';
import type {
  PayrollConcept,
  PayrollConceptType,
  PayrollItem,
  PayrollLine,
  PayrollPeriod,
  PayrollPeriodDetail,
  PayrollSettings,
} from './types/payroll';
import type {
  EmployeeSettlementResponse,
} from './types/shifts';

export const payrollEndpoints = (builder: TenantBuilder) => ({
  getMyPayroll: builder.query<
    EmployeeSettlementResponse,
    { month?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees/me/payroll',
      params: args ?? {},
    }),
    providesTags: ['Shifts'],
  }),
  getPayrollSettings: builder.query<
    { settings: PayrollSettings },
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/nm/payroll/settings',
      params: args ?? undefined,
    }),
    providesTags: ['Payroll'],
  }),
  updatePayrollSettings: builder.mutation<
    { settings: PayrollSettings },
    PayrollSettings
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/payroll/settings',
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['Payroll'],
  }),
  getPayrollConcepts: builder.query<
    { items: PayrollConcept[] },
    {
      concept_type?: PayrollConceptType;
      include_inactive?: boolean;
    } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/nm/payroll/concepts',
      params: args ?? undefined,
    }),
    providesTags: ['Payroll'],
  }),
  createPayrollConcept: builder.mutation<
    { id: string },
    Omit<PayrollConcept, 'id'>
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/payroll/concepts',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Payroll'],
  }),
  updatePayrollConcept: builder.mutation<
    { ok: boolean },
    { id: string; body: Partial<Omit<PayrollConcept, 'id'>> }
  >({
    query: ({ id, body }) => ({
      url: `/v1/tenant/nm/payroll/concepts/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Payroll'],
  }),
  getPayrollPeriods: builder.query<
    { items: PayrollPeriod[] },
    { year?: number } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/nm/payroll/periods',
      params: args ?? undefined,
    }),
    providesTags: ['Payroll'],
  }),
  createPayrollPeriod: builder.mutation<
    { id: string },
    { year: number; month: number }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/payroll/periods',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Payroll'],
  }),
  getPayrollPeriod: builder.query<PayrollPeriodDetail, string>({
    query: (id) => `/v1/tenant/nm/payroll/periods/${id}`,
    providesTags: ['Payroll'],
  }),
  calculatePayrollPeriod: builder.mutation<
    { ok: boolean; totals: PayrollPeriod['totals'] },
    string
  >({
    query: (id) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/calculate`,
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['Payroll'],
  }),
  reviewPayrollPeriod: builder.mutation<{ status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/review`,
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['Payroll'],
  }),
  approvePayrollPeriod: builder.mutation<{ status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/approve`,
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['Payroll'],
  }),
  payPayrollPeriod: builder.mutation<{ status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/pay`,
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['Payroll'],
  }),
  closePayrollPeriod: builder.mutation<{ status: string }, string>({
    query: (id) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/close`,
      method: 'POST',
      body: {},
    }),
    invalidatesTags: ['Payroll'],
  }),
  reopenPayrollPeriod: builder.mutation<
    { status: string },
    { id: string; reason: string }
  >({
    query: ({ id, reason }) => ({
      url: `/v1/tenant/nm/payroll/periods/${id}/reopen`,
      method: 'POST',
      body: { reason },
    }),
    invalidatesTags: ['Payroll'],
  }),
  addPayrollAdjustment: builder.mutation<
    { id: string },
    {
      periodId: string;
      employee_id: string;
      concept_code: string;
      amount: number;
      reason: string;
      evidence_path?: string | null;
    }
  >({
    query: ({ periodId, ...body }) => ({
      url: `/v1/tenant/nm/payroll/periods/${periodId}/adjustments`,
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Payroll'],
  }),
  getPayrollItem: builder.query<
    {
      item: PayrollItem;
      lines: PayrollLine[];
    },
    string
  >({
    query: (id) => `/v1/tenant/nm/payroll/items/${id}`,
    providesTags: ['Payroll'],
  }),
});
