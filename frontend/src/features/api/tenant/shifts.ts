import type { TenantBuilder } from './base';
import type {
  EmployeeSettlementResponse,
  MyShiftBoardResponse,
  ShiftBoardResponse,
  ShiftGridResponse,
  ShiftGroup,
  ShiftSettings,
  ShiftTemplate,
} from './types/shifts';

export const shiftsEndpoints = (builder: TenantBuilder) => ({
  getShifts: builder.query<
    ShiftBoardResponse,
    { date?: string; area_id?: string } | void
  >({
    query: (args) => ({ url: '/v1/tenant/nm/shifts', params: args ?? {} }),
    providesTags: ['Shifts'],
  }),
  getShiftSettings: builder.query<{ settings: ShiftSettings }, void>({
    query: () => '/v1/tenant/nm/shift-settings',
    providesTags: ['Shifts'],
  }),
  updateShiftSettings: builder.mutation<
    { settings: ShiftSettings },
    ShiftSettings
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shift-settings',
      method: 'PUT',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  getShiftTemplates: builder.query<{ items: ShiftTemplate[] }, void>({
    query: () => '/v1/tenant/nm/shift-templates',
    providesTags: ['Shifts'],
  }),
  assignShift: builder.mutation<
    { id: string; hours: number },
    {
      employee_id: string;
      site_id?: string | null;
      shift_date: string;
      template_id?: string | null;
      start_time: string;
      end_time: string;
      break_minutes?: number;
      shift_kind?: 'oficina' | 'operativo' | 'especial' | 'administrativo';
      is_holiday?: boolean;
      is_additional?: boolean;
      extra_hours?: number;
      notes?: string | null;
    }
  >({
    query: (body) => ({ url: '/v1/tenant/nm/shifts', method: 'POST', body }),
    invalidatesTags: ['Shifts'],
  }),
  getShiftGroups: builder.query<{ items: ShiftGroup[] }, void>({
    query: () => '/v1/tenant/nm/shift-groups',
    providesTags: ['Shifts'],
  }),
  autoAssignShiftGroups: builder.mutation<
    { assigned: number; groups: number; area_id: string | null },
    { area_id?: string } | void
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shift-groups/auto-assign',
      method: 'POST',
      body: body ?? {},
    }),
    invalidatesTags: ['Shifts'],
  }),
  assignShiftGroup: builder.mutation<
    { ok: boolean },
    {
      employee_id: string;
      group_id: string;
      rotation_start_date?: string;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shift-groups/assign',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  updateShiftGroup: builder.mutation<
    { id: string; code: string; sequence: string; start_offset: number },
    {
      id: string;
      name?: string;
      sequence?: string;
      start_offset?: number;
    }
  >({
    query: ({ id, ...body }) => ({
      url: `/v1/tenant/nm/shift-groups/${id}`,
      method: 'PATCH',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  fillAreaShiftSequences: builder.mutation<
    {
      area_id: string;
      month: string;
      employees: number;
      created: number;
      skipped: number;
      replaced: number;
    },
    { area_id: string; month: string; replace_generated?: boolean }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shifts/fill-area',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  publishShiftBoard: builder.mutation<
    {
      id: string;
      scope: 'employee' | 'area';
      month: string;
      employee_id: string | null;
      area_id: string | null;
      published_at: string;
    },
    { month: string; employee_id?: string; area_id?: string }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shifts/publish',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  getShiftGrid: builder.query<
    ShiftGridResponse,
    { month: string; area_id?: string }
  >({
    query: (args) => ({
      url: '/v1/tenant/nm/shifts/grid',
      params: args,
    }),
    providesTags: ['Shifts'],
  }),
  getEmployeeSettlement: builder.query<
    EmployeeSettlementResponse,
    { employee_id: string; month: string; area_id?: string }
  >({
    query: (args) => ({
      url: '/v1/tenant/nm/shifts/settlement',
      params: args,
    }),
    providesTags: ['Shifts'],
  }),
  acceptPayrollSettlement: builder.mutation<
    {
      id: string;
      accepted_at: string;
      accepted_by_name: string | null;
      totals: Record<string, unknown>;
    },
    { employee_id: string; month: string }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shifts/settlement/accept',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  getMyShiftBoard: builder.query<
    MyShiftBoardResponse,
    { month?: string } | void
  >({
    query: (args) => ({
      url: '/v1/tenant/employees/me/shift-board',
      params: args ?? {},
    }),
    providesTags: ['Shifts'],
  }),
});
