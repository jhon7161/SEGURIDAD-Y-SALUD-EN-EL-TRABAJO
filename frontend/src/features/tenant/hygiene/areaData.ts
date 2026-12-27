import { tenantApi } from '../../api/tenantApi';
import type { OccupationalDraft } from '../sst/OccupationPicker';
export type AreaDraft = OccupationalDraft & {
  site_id: string;
  area_id: string;
  position_id: string;
  process: string;
  activity: string;
  evaluation_date: string;
  profileYear: number;
  area_link: { profile: string; task: string };
};
export type Task = {
  id: string;
  process: string;
  activity: string;
  task: string;
  routine: boolean;
  positions: string[];
};
export type Profile = {
  tasks: Task[];
  resources: string;
  threats: { code: string; title: string; steps: string }[];
};
export type Revision = {
  id: string;
  revision: number;
  year: number;
  recorded_at: string;
  data: Profile & {
    general?: {
      process_description: string;
      work_schedule: string;
      worker_count: number;
      hazards: string;
    };
    positions: { id: string; name: string }[];
  };
};
type Result = {
  editable: boolean;
  cycleStatus?: string | null;
  activeYear?: number | null;
  history: Revision[];
  previous?: { year: number; data: Profile };
};
type Scope = { tenant: string; areaId: string; year: number };
const path = ({ areaId, year }: Scope) =>
  '/v1/tenant/sst/hygiene/areas/' + areaId + '/profile/' + year;
export const areaApi = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    areaProfile: b.query<Result, Scope>({
      query: path,
      keepUnusedDataFor: 0,
      providesTags: ['HygieneAreas'],
    }),
    saveAreaProfile: b.mutation<
      Result,
      { scope: Scope; body: Profile & { revision: number } }
    >({
      query: ({ scope, body }) => ({ url: path(scope), method: 'PUT', body }),
      invalidatesTags: ['HygieneAreas'],
    }),
  }),
});
export function totals(
  rows: { required_count: number; current_count: number }[],
) {
  const required = rows.reduce((n, r) => n + Number(r.required_count), 0);
  const current = rows.reduce((n, r) => n + Number(r.current_count), 0);
  const missing = rows.reduce(
    (n, r) => n + Math.max(0, r.required_count - r.current_count),
    0,
  );
  return {
    required,
    current,
    missing,
    coverage: required
      ? (((required - missing) * 100) / required).toLocaleString('es-CO', {
          maximumFractionDigits: 1,
        }) + ' %'
      : '—',
  };
}
