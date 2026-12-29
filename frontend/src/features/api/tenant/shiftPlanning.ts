import type { TenantBuilder } from './base';

export const shiftPlanningEndpoints = (builder: TenantBuilder) => ({
  fillShiftSequence: builder.mutation<
    {
      group: string;
      created: number;
      skipped: number;
      replaced: number;
      days: number;
      anchor: string;
    },
    {
      employee_id: string;
      month: string;
      group_id?: string;
      replace_generated?: boolean;
    }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shifts/fill',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
  fillAdministrativeMonth: builder.mutation<
    {
      template: string;
      created: number;
      skipped: number;
      replaced: number;
      days: number;
    },
    { employee_id: string; month: string; replace_generated?: boolean }
  >({
    query: (body) => ({
      url: '/v1/tenant/nm/shifts/admin-fill',
      method: 'POST',
      body,
    }),
    invalidatesTags: ['Shifts'],
  }),
});
