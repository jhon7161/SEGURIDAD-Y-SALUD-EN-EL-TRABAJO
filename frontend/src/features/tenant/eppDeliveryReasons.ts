export const EPP_DELIVERY_REASONS = [
  { value: 'ingreso', label: 'Ingreso / vinculación' },
  { value: 'dotacion', label: 'Dotación periódica' },
  { value: 'reposicion', label: 'Reposición por desgaste' },
  { value: 'cambio', label: 'Cambio por daño o pérdida' },
  { value: 'vencimiento', label: 'Vencimiento del EPP' },
  { value: 'otro', label: 'Otro motivo' },
] as const;

export type EppDeliveryReason = (typeof EPP_DELIVERY_REASONS)[number]['value'];

export const EPP_DELIVERY_REASON_LABELS: Record<string, string> =
  Object.fromEntries(
    EPP_DELIVERY_REASONS.map((reason) => [reason.value, reason.label]),
  );

export function eppDeliveryReasonLabel(
  value: string | null | undefined,
): string {
  if (!value) return 'Sin motivo registrado';
  return EPP_DELIVERY_REASON_LABELS[value] ?? value;
}
