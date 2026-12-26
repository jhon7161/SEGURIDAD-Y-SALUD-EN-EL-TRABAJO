import type { SgsstCatalogItem, SstRiskAssessment } from '../../api/tenantApi';
import exposures from './exposures.json';
export type CatalogLink = {
  id: string;
  proposal: string;
  revision: number;
  expected_notes: string | null;
};
export type Revision = {
  item_id: string;
  revision: number;
  proposal: string;
  before: string | null;
  after: string | null;
  code: string;
  at: string;
  author: string;
};
export type LinkedAssessment = SstRiskAssessment & {
  catalog_history?: Revision[];
};
const labels = [
  'Eliminación',
  'Sustitución',
  'Ingeniería',
  'Administrativos',
  'EPP',
];
export function proposalOf(item?: SgsstCatalogItem) {
  const v = item?.metadata?.controls;
  if (
    Array.isArray(v) &&
    v.length === 5 &&
    v.every((x) => typeof x === 'string' && x.trim())
  )
    return v
      .map((x, i) => labels[i] + ': ' + x.trim().replace(/\n+/g, ' · '))
      .join('\n');
  const steps = item?.metadata?.steps;
  return typeof steps === 'string' ? steps.trim() : '';
}
export function sourceOf(
  row: LinkedAssessment,
  catalog: Map<string, SgsstCatalogItem>,
) {
  const last = row.catalog_history?.[0];
  if (last) return catalog.get(last.item_id);
  const cuoc = row.notes?.match(/^\[CUOC (\d{5}) · (P\d{2})\]/);
  if (cuoc && exposures.find((x) => x.id === cuoc[2])?.base === row.hazard_code)
    return catalog.get('CUOC-' + cuoc[1] + '-' + cuoc[2]);
  const codes = Array.from(
    row.notes?.matchAll(/^\[([\w:-]+)\].* · Propuestas por evaluar$/gm) ?? [],
  );
  if (codes.length === 1 && codes[0][1].split(':')[0] === row.hazard_code)
    return catalog.get('PREV-' + codes[0][1]);
  return undefined;
}
export function isPending(row: LinkedAssessment, item?: SgsstCatalogItem) {
  return (
    !!item?.is_active &&
    !!proposalOf(item) &&
    proposalOf(item) !== row.catalog_history?.[0]?.proposal
  );
}
export function mergeProposal(row: LinkedAssessment, proposal: string) {
  const current = row.notes ?? '';
  const previous = row.catalog_history?.[0]?.proposal;
  if (current.includes(proposal)) return current;
  if (previous && current.split(previous).length === 2)
    return current.replace(previous, () => proposal);
  return [current, 'Propuesta actualizada por revisar', proposal]
    .filter(Boolean)
    .join('\n');
}
