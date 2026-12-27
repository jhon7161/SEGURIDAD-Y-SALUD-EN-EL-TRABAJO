import { tenantApi } from '../../api/tenantApi';
import { useAppSelector } from '../../../app/hooks';
export type Kind = 'medical' | 'epp' | 'programs' | 'measurement';
export type Guide = Record<Kind, string[]> & {
  training: string;
  inspection: string[];
  notes: string;
  enabled: boolean;
};
export type Item = {
  id: string;
  label: string;
  item_code: string;
  steps?: string;
  controls?: string[];
  year?: number;
  revision?: number;
  data?: Guide;
};
export type Relation = {
  id: string;
  area_id: string;
  position_id: string;
  task: string;
  area: string;
  position: string;
  item_id: string;
};
type Scope = { tenant: string; year: number };
type Board = {
  items: Item[];
  links: Relation[];
  options: Record<Kind, { id: string; name: string }[]>;
  editable: boolean;
  activeYear?: number;
};
const path = ({ year }: Scope) => '/v1/tenant/sst/prevention-guides/' + year;
export const guides = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    preventionGuides: b.query<Board, Scope>({
      query: path,
      keepUnusedDataFor: 0,
      providesTags: [
        'Sgsst',
        'RiskMatrix',
        'HygieneConfig',
        'EppOverview',
        'Profesiograms',
      ],
    }),
    saveGuide: b.mutation<
      { revision: number },
      Scope & { item: string; revision: number; data: Guide }
    >({
      query: ({ tenant, year, ...body }) => ({
        url: path({ tenant, year }),
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sgsst'],
    }),
  }),
});
export function useGuides(year: number, skip = false) {
  const ctx = useAppSelector((s) => s.auth.context);
  const tenant = ctx?.tenant_id ?? '';
  const q = guides.usePreventionGuidesQuery(
    { tenant, year },
    { skip: skip || !tenant || !ctx?.permissions.includes('sst.read') },
  );
  const board = q.currentData;
  const active = (board?.items ?? []).flatMap((item) =>
    item.year === year && item.data?.enabled
      ? [
          {
            item,
            data: item.data,
            links: (board?.links ?? []).filter((l) => l.item_id === item.id),
          },
        ]
      : [],
  );
  return { q, tenant, board, active };
}
