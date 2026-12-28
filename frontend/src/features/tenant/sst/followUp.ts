import type {
  SstRiskControl,
  SstRiskControlOverview,
} from '../../api/tenantApi';
export const priorities = {
  all: 'Todo el seguimiento',
  overdue: 'Controles vencidos',
  soon: 'Hoy y próximos 7 días',
  missing: 'Sin responsable o fecha',
  verify: 'Por verificar',
  review: 'Revisión pendiente',
  evaluate: 'Sin valoración anual',
  event: 'Con eventos',
  eventReview: 'Revisar por eventos',
  surveillance: 'Brechas de vigilancia',
};
export type Priority = keyof typeof priorities;
export function groupControls(rows: SstRiskControlOverview[]) {
  const grouped = new Map<string, SstRiskControlOverview[]>();
  for (const row of rows) {
    const group = grouped.get(row.risk_assessment_id);
    if (group) group.push(row);
    else grouped.set(row.risk_assessment_id, [row]);
  }
  return grouped;
}
export function openControl(c: SstRiskControl) {
  return !['verificado', 'cerrado'].includes(c.status);
}
export function weekEnd(today: string) {
  const d = new Date(today + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}
export function followUp(
  controls: SstRiskControl[],
  today: string,
  end: string,
  review: boolean,
  evaluate: boolean,
  event: boolean,
) {
  const tags = new Set<Priority>();
  if (review) tags.add('review');
  if (evaluate) tags.add('evaluate');
  if (event) tags.add('event');
  for (const c of controls) {
    if (!openControl(c)) continue;
    tags.add('all');
    if (c.status === 'implementado') tags.add('verify');
    if (!c.due_date || !c.responsible?.trim()) tags.add('missing');
    if (c.due_date && c.due_date < today) tags.add('overdue');
    if (c.due_date && c.due_date >= today && c.due_date <= end)
      tags.add('soon');
  }
  if (tags.size) tags.add('all');
  return tags;
}
