import type {
  SstCaseArea,
  SstCaseCategory,
  SstCasePriority,
  SstCaseStatus,
} from '../../api/tenantApi';

export const CASE_AREA_LABELS: Record<SstCaseArea, string> = {
  sst: 'SST',
  tic: 'TIC',
  mantenimiento: 'Mantenimiento',
  activos_fijos: 'Activos fijos',
  compras: 'Compras',
};

export const CASE_STATUS_LABELS: Record<SstCaseStatus, string> = {
  open: 'Abierto',
  in_progress: 'En gestión',
  waiting: 'En espera',
  resolved: 'Resuelto',
  closed: 'Cerrado',
  cancelled: 'Cancelado',
};

export const CASE_PRIORITY_LABELS: Record<SstCasePriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
};

export const CASE_CATEGORY_LABELS: Record<SstCaseCategory, string> = {
  infraestructura: 'Infraestructura',
  equipo: 'Equipo o mobiliario',
  tecnologia: 'Tecnología',
  seguridad: 'Seguridad y salud',
  compras: 'Compra',
  otro: 'Otro',
};

export const CASE_AREA_ORDER: SstCaseArea[] = [
  'sst',
  'tic',
  'mantenimiento',
  'activos_fijos',
  'compras',
];

const STATUS_TONE: Record<SstCaseStatus, string> = {
  open: 'info',
  in_progress: 'warn',
  waiting: 'warn',
  resolved: 'ok',
  closed: 'ok',
  cancelled: 'danger',
};

const PRIORITY_TONE: Record<SstCasePriority, string> = {
  low: 'neutral',
  medium: 'info',
  high: 'warn',
  critical: 'danger',
};

export function areaLabel(area: string): string {
  return CASE_AREA_LABELS[area as SstCaseArea] ?? area;
}

export function statusLabel(status: string): string {
  return CASE_STATUS_LABELS[status as SstCaseStatus] ?? status;
}

export function priorityLabel(priority: string): string {
  return CASE_PRIORITY_LABELS[priority as SstCasePriority] ?? priority;
}

export function categoryLabel(category: string): string {
  return CASE_CATEGORY_LABELS[category as SstCaseCategory] ?? category;
}

export function statusTone(status: string): string {
  return STATUS_TONE[status as SstCaseStatus] ?? 'neutral';
}

export function priorityTone(priority: string): string {
  return PRIORITY_TONE[priority as SstCasePriority] ?? 'neutral';
}
