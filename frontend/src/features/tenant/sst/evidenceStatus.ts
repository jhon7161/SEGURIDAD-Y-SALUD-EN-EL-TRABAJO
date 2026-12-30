import type { SstStandardEvidence } from '../../api/tenantApi';

const reasons = {
  missing_file: 'Sin archivo',
  future: 'Firma futura',
  expired: 'Vencida',
  returned: 'Devuelta',
  pending: 'En revisión',
  superseded: 'Versión anterior',
};

export function evidenceStatus(item: SstStandardEvidence) {
  const block = item.verification_block ?? (item.validity === 'expired' ? 'expired' : null);
  if (block) return { eligible: false, label: reasons[block], tone: block === 'pending' ? 'warning' : 'error' };
  return item.validity === 'expiring'
    ? { eligible: true, label: 'Por vencer', tone: 'warning' }
    : { eligible: true, label: 'Vigente', tone: 'success' };
}
