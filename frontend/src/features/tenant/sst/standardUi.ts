import type {
  SstAuditResult,
  SstAuditSeverity,
  SstAuditStatus,
  SstStandardWorkspaceStatus,
} from '../../api/tenantApi';

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatCurrency(
  value: number | string | null | undefined,
): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '0';
  return new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 2,
  }).format(amount);
}

export function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function textValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

export function booleanValue(value: unknown): boolean {
  return value === true || value === 'true';
}

export function numberValue(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function arrayValue<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function isDateExpired(value: string | null | undefined): boolean {
  if (!value) return false;
  return value < todayIso();
}

export function isDateSoon(value: string | null | undefined, days = 30): boolean {
  if (!value) return false;
  const target = new Date(`${value}T00:00:00`);
  if (Number.isNaN(target.getTime())) return false;
  const now = new Date();
  const limit = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return target <= limit;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function statusLabelEs(status: SstStandardWorkspaceStatus): string {
  switch (status) {
    case 'compliant':
      return 'Cumple';
    case 'partial':
      return 'Parcial';
    case 'non_compliant':
      return 'No cumple';
    case 'not_applicable':
      return 'No aplica';
    default:
      return 'Pendiente';
  }
}

export function auditResultLabel(result: SstAuditResult): string {
  switch (result) {
    case 'conforme':
      return 'Conforme';
    case 'conforme_con_observaciones':
      return 'Conforme con observaciones';
    case 'no_conforme':
      return 'No conforme';
    case 'no_aplica':
      return 'No aplica';
    default:
      return result;
  }
}

export function auditResultClass(result: SstAuditResult): string {
  switch (result) {
    case 'conforme':
      return 'badge badge--self-compliant';
    case 'conforme_con_observaciones':
      return 'badge badge--self-partial';
    case 'no_conforme':
      return 'badge badge--self-non-compliant';
    case 'no_aplica':
      return 'badge badge--self-na';
    default:
      return 'badge badge--none';
  }
}

export function auditSeverityLabel(
  severity: SstAuditSeverity | null | undefined,
): string {
  switch (severity) {
    case 'baja':
      return 'Severidad baja';
    case 'media':
      return 'Severidad media';
    case 'alta':
      return 'Severidad alta';
    case 'critica':
      return 'Severidad crítica';
    default:
      return 'Sin severidad';
  }
}

export function auditStatusLabel(status: SstAuditStatus): string {
  return status === 'closed' ? 'Cerrada' : 'Abierta';
}

export function missingRequiredFields(
  fields: Array<{ key: string; label: string; required: boolean }>,
  payload: Record<string, unknown>,
): string[] {
  return fields
    .filter((field) => field.required)
    .filter((field) => {
      const value = payload[field.key];
      if (value === null || value === undefined) return true;
      if (typeof value === 'string') return value.trim().length === 0;
      if (Array.isArray(value)) return value.length === 0;
      return false;
    })
    .map((field) => field.label);
}
