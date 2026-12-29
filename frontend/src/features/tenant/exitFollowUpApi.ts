import { tenantApi } from '../api/tenantApi';

const exitApi = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    exitFollowUp: b.query<
      { items: { id: string; name: string; date: string; units: number; clearance_pending: boolean; exam: string | null }[] },
      { tenant: string; user: string }
    >({
      query: () => '/v1/tenant/sst/exit-follow-up',
      providesTags: ['Employees', 'EppReturns', 'EppDeliveries', 'EmoExams'],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useExitFollowUpQuery } = exitApi;
