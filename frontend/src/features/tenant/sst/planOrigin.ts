import type { SstEcosystemDesign } from '../../api/tenantApi';

const SOURCE_LABELS: Record<string, string> = {
  control: 'Control de riesgo',
  inspection: 'Inspección de área',
  atel: 'Investigación AT/EL',
  threat: 'Amenaza / emergencia',
  sve: 'Vigilancia epidemiológica',
  epi: 'Boletín epidemiológico',
  guide: 'Guía de prevención',
  legal: 'Matriz legal',
};

export function planSourceLabel(source?: string) {
  return source ? (SOURCE_LABELS[source] ?? source) : '';
}

export function reactivateActivity(
  design: SstEcosystemDesign,
  kind: 'plan' | 'training',
  id: string,
): SstEcosystemDesign {
  if (kind === 'plan') {
    return {
      ...design,
      plan: design.plan.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'planned',
              progress: 0,
              cancel_reason: undefined,
              cancelled_at: undefined,
              cancel_source: undefined,
              execution_review: undefined,
              reevaluation: undefined,
            }
          : item,
      ),
    };
  }
  return {
    ...design,
    training: design.training.map((item) =>
      item.id === id
        ? {
            ...item,
            status: 'planned',
            cancel_reason: undefined,
            cancelled_at: undefined,
            cancel_source: undefined,
            execution_review: undefined,
            reevaluation: undefined,
          }
        : item,
    ),
  };
}

export function cancelledActivityText(item: {
  cancel_reason?: string;
  cancel_source?: 'user' | 'origin';
}) {
  const origin = item.cancel_source === 'origin' ? ' desde el origen' : '';
  return `Cancelada${origin} en el plan anual${item.cancel_reason ? ` · ${item.cancel_reason}` : ''}`;
}
