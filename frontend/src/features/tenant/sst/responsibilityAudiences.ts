import type { SstResponsibilityAudience } from '../../api/tenantApi';

export const RESPONSIBILITY_AUDIENCE_LABELS: Record<
  SstResponsibilityAudience,
  string
> = {
  manager: 'Gerente / alta dirección',
  management: 'Alta dirección',
  sst_responsible: 'Responsable SST',
  all_workers: 'Todos los trabajadores',
  copasst: 'COPASST',
  convivencia: 'Comité de convivencia',
  arl: 'ARL',
  contractor: 'Contratistas',
  standard: 'Responsabilidad por estándar',
  other: 'Otra responsabilidad',
};

export const RESPONSIBILITY_AUDIENCE_ORDER: SstResponsibilityAudience[] = [
  'manager',
  'management',
  'sst_responsible',
  'all_workers',
  'copasst',
  'convivencia',
  'arl',
  'contractor',
  'standard',
  'other',
];
