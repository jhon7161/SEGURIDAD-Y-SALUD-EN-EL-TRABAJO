import { useCallback } from 'react';
import { useCreateUploadUrlMutation } from '../../api/tenantApi';
import { allowedMime, uploadFileToSignedUrl } from '../files';

export const DRIVER_STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  inactive: 'Inactivo',
  suspended: 'Suspendido',
};

export const DRIVER_TYPE_LABELS: Record<string, string> = {
  interno: 'Interno',
  externo: 'Externo',
  contratista: 'Contratista',
};

export const VEHICLE_STATUS_LABELS: Record<string, string> = {
  active: 'Operativo',
  maintenance: 'En mantenimiento',
  out_of_service: 'Fuera de servicio',
  retired: 'Retirado',
};

export const OWNERSHIP_LABELS: Record<string, string> = {
  propio: 'Propio',
  leasing: 'Leasing',
  arrendado: 'Arrendado',
  tercero: 'Tercero',
};

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  soat: 'SOAT',
  tecnomecanica: 'Revisión técnico-mecánica',
  seguro_todo_riesgo: 'Seguro todo riesgo',
  seguro_responsabilidad_civil: 'Seguro responsabilidad civil',
  tarjeta_circulacion: 'Tarjeta de circulación',
  permiso_transporte: 'Permiso de transporte',
  otro: 'Otro documento',
};

export const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  preventivo: 'Preventivo',
  correctivo: 'Correctivo',
  inspeccion: 'Inspección',
};

export const INSPECTION_TYPE_LABELS: Record<string, string> = {
  preoperacional: 'Preoperacional',
  periodica: 'Periódica',
  extraordinaria: 'Extraordinaria',
};

export const INSPECTION_RESULT_LABELS: Record<string, string> = {
  approved: 'Aprobada',
  with_findings: 'Con hallazgos',
  rejected: 'Rechazada',
};

export const ROUTE_TYPE_LABELS: Record<string, string> = {
  urbana: 'Urbana',
  regional: 'Regional',
  nacional: 'Nacional',
  rural: 'Rural',
};

export const RISK_LEVEL_LABELS: Record<string, string> = {
  bajo: 'Bajo',
  medio: 'Medio',
  alto: 'Alto',
  critico: 'Crítico',
};

export const APPROVAL_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  approved: 'Aprobada',
  suspended: 'Suspendida',
};

export const TRIP_STATUS_LABELS: Record<string, string> = {
  planned: 'Programado',
  in_progress: 'En curso',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

export const MODALITY_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  virtual: 'Virtual',
  mixta: 'Mixta',
};

export const INCIDENT_TYPE_LABELS: Record<string, string> = {
  colision: 'Colisión',
  atropello: 'Atropello',
  volcamiento: 'Volcamiento',
  varada: 'Varada',
  otro: 'Otro',
};

export const SEVERITY_LABELS: Record<string, string> = {
  leve: 'Leve',
  grave: 'Grave',
  mortal: 'Mortal',
};

export const INCIDENT_STATUS_LABELS: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En seguimiento',
  closed: 'Cerrado',
};

export const PLAN_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  approved: 'Aprobado',
  in_progress: 'En ejecución',
  closed: 'Cerrado',
};

export const ACTIVITY_COMPONENT_LABELS: Record<string, string> = {
  diagnostico: 'Diagnóstico',
  planeacion: 'Planeación',
  implementacion: 'Implementación',
  seguimiento: 'Seguimiento',
  evaluacion: 'Evaluación',
  general: 'General',
};

export const ACTIVITY_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  in_progress: 'En progreso',
  done: 'Cumplida',
  cancelled: 'Cancelada',
};

export const EXPIRY_STATUS_LABELS: Record<string, string> = {
  missing: 'Sin fecha',
  expired: 'Vencido',
  warning: 'Por vencer',
  valid: 'Vigente',
};

export const MEDICAL_CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  aplazado: 'Aplazado',
  no_apto: 'No apto',
};

export function statusLabel(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return '—';
  return map[value] ?? value;
}

export function statusBadgeClass(value: string | null | undefined): string {
  switch (value) {
    case 'active':
    case 'approved':
    case 'valid':
    case 'done':
    case 'completed':
    case 'closed':
      return 'badge badge--comp-done';
    case 'warning':
    case 'in_progress':
    case 'maintenance':
    case 'draft':
    case 'planned':
    case 'pending':
    case 'with_findings':
      return 'badge badge--comp-pending';
    case 'expired':
    case 'out_of_service':
    case 'suspended':
    case 'rejected':
    case 'mortal':
    case 'critico':
      return 'badge badge--comp-overdue';
    case 'inactive':
    case 'retired':
    case 'cancelled':
    case 'not_applicable':
      return 'badge badge--comp-na';
    case 'alto':
    case 'grave':
    case 'open':
      return 'badge badge--comp-soon';
    default:
      return 'badge badge--none';
  }
}

export function riskBadgeClass(risk: string | null | undefined): string {
  switch (risk) {
    case 'bajo':
      return 'badge badge--comp-done';
    case 'medio':
      return 'badge badge--comp-pending';
    case 'alto':
      return 'badge badge--comp-soon';
    case 'critico':
      return 'badge badge--comp-overdue';
    default:
      return 'badge badge--none';
  }
}

export function formatCurrency(value: number | string | null | undefined): string {
  const numeric = Number(value ?? 0);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(numeric) ? numeric : 0);
}

export function formatDateShort(value: string | null | undefined): string {
  if (!value) return '—';
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function daysText(days: number | null | undefined): string {
  if (days === null || days === undefined) return 'Sin fecha';
  if (days < 0) {
    const n = Math.abs(days);
    return `Vencido hace ${n} día${n === 1 ? '' : 's'}`;
  }
  if (days === 0) return 'Vence hoy';
  return `Faltan ${days} día${days === 1 ? '' : 's'}`;
}

export function keyLabels(
  keys: string[],
  labels: Record<string, string>,
): Array<{ key: string; label: string }> {
  return keys.map((key) => ({ key, label: labels[key] ?? key }));
}

export function usePesvUpload() {
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const upload = useCallback(
    async (file: File): Promise<{ path: string; name: string }> => {
      const mime = allowedMime(file);
      if (!mime) {
        throw new Error('El archivo debe ser PDF, PNG, JPG o WEBP.');
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('El archivo no puede superar 10 MB.');
      }
      const signed = await createUploadUrl({
        purpose: 'pesv_evidence',
        file_name: file.name,
        mime_type: mime,
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(signed, file);
      return { path: signed.path, name: file.name };
    },
    [createUploadUrl],
  );
  return upload;
}

export function downloadCsv(filename: string, rows: Array<Array<unknown>>): void {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const text = cell === null || cell === undefined ? '' : String(cell);
          return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(';'),
    )
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
