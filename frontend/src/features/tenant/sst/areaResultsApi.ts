import { tenantApi } from '../../api/tenantApi';
export type Row = {
  area_id: string | null;
  area: string;
  site: string | null;
  assessments: number;
  evaluated: number;
  residual: number;
  reduced: number;
  increased: number;
  unchanged: number;
  controls: number;
  verified: number;
  waiting: number;
  overdue: number;
};
type Pending = {
  risk_assessment_id: string;
  id: string;
  task: string;
  hazard_name: string | null;
  area_name: string | null;
  position_name: string | null;
  workers_exposed: number | null;
  annual_nr: string | null;
  description: string;
  responsible: string | null;
  due_date: string | null;
  status: string;
  overdue: boolean | null;
};
export const areaResultsApi = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    areaPending: b.query<
      { items: Pending[] },
      { tenant: string; year: number; area: string }
    >({
      query: ({ year, area }) =>
        '/v1/tenant/sst/risk-area-results/' + year + '/pending/' + area,
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'Areas', 'TenantSites'],
    }),
    riskAreaResults: b.query<
      { year: number; items: Row[] },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/risk-area-results/' + year,
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'Areas', 'TenantSites'],
    }),
  }),
});
