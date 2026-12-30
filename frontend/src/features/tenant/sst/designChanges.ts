import type {
  SstEcosystemDesign, SstEcosystemDesignInput, SstEcosystemOverview,
} from '../../api/tenantApi';

function listChanges<T extends { id: string }>(previous: T[], next: T[]) {
  const existing = new Map(previous.map(row => [row.id, JSON.stringify(row)]));
  const rows = next.filter(row => existing.get(row.id) !== JSON.stringify(row));
  if (!rows.length && next.length === previous.length &&
      next.every((row, i) => row.id === previous[i].id)) return undefined;
  return { order: next.map(row => row.id), rows };
}

export function designChanges(
  base: SstEcosystemOverview,
  next: SstEcosystemDesign,
): SstEcosystemDesignInput {
  // Un servidor previo sin revisión solo entiende diseños completos.
  if (!base.designRevision) return next;
  const expected_revision = base.designRevision;
  if (!base.cycle.exists) return { ...next, expected_revision };
  const { plan, training, ...fields } = next;
  return {
    ...fields,
    expected_revision,
    plan_changes: listChanges(base.design.plan, plan),
    training_changes: listChanges(base.design.training, training),
  };
}
