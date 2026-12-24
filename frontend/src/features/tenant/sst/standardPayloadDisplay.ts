import { formatDateOnly, formatDateTime } from '../../../lib/format';

export type PayloadFieldKind = 'text' | 'date' | 'file' | 'long';

export interface PayloadField {
  key: string;
  label: string;
  value: string;
  displayValue: string;
  kind: PayloadFieldKind;
  filePath?: string;
}

const HIDDEN_KEYS = new Set([
  'id',
  'tenant_id',
  'standard_code',
  'record_id',
  'membership_id',
  'employee_id',
  'assignment_id',
  'user_id',
  'created_by',
  'updated_by',
  'source_ref',
  'matrix_rows',
  'matrix_columns',
  'participant_list',
  'participant_count',
]);

const VALUE_LABELS: Record<string, string> = {
  gtc45: 'Matriz GTC 45',
};

const COMMON_LABELS: Record<string, string> = {  full_name: 'Responsable',
  responsible_name: 'Responsable',
  document_number: 'Documento',
  position_name: 'Cargo',
  designation_date: 'Fecha de designación',
  license_number: 'Número de licencia SST',
  license_expires_at: 'Vigencia de la licencia SST',
  course_date: 'Fecha del curso de 50 horas',
  course_expires_at: 'Vigencia del curso de 50 horas',
  act_file_path: 'Acta de designación',
  license_file_path: 'Licencia SST',
  course_file_path: 'Certificado del curso',
  notes: 'Observaciones',
  change_notes: 'Observaciones del cambio',
  change_reason: 'Motivo del cambio',
  participants: 'Participantes',
  findings: 'Hallazgos',
  matrix_date: 'Fecha de la matriz',
  update_date: 'Fecha de actualización',
  areas_covered: 'Áreas cubiertas',
  risk_count: 'Peligros valorados',
  control_count: 'Controles registrados',
  source: 'Origen',
  auto_synced_at: 'Última sincronización',
  year: 'Año',
  course_hours: 'Horas del curso',
  signed_date: 'Fecha de firma',
  due_date: 'Fecha compromiso',
  start_date: 'Fecha de inicio',
  end_date: 'Fecha de fin',
  title: 'Título',
  description: 'Descripción',
  responsible: 'Responsable',
  status: 'Estado',
  evidence: 'Evidencia',
  ips_name: 'IPS encargada de exámenes',
  ips_nit: 'NIT de la IPS',
  ips_phone: 'Teléfono de la IPS',
  ips_contact: 'Contacto de la IPS',
  ips_email: 'Correo de la IPS',
  ips_address: 'Dirección de la IPS',
  ips_notes: 'Observaciones de la IPS',
  contract_number: 'Número de contrato u orden',
  contract_modality: 'Modalidad del contrato',
  contract_start_date: 'Inicio del contrato',
  contract_end_date: 'Terminación o vigencia del contrato',
  contract_status: 'Estado del contrato',
  contract_object: 'Objeto o alcance del contrato',
  contract_notes: 'Observaciones del contrato',
  custodian: 'Custodio o entidad responsable',
  custody_type: 'Tipo de custodia',
  agreement_date: 'Fecha del acuerdo de custodia',
  storage_location: 'Ubicación de custodia',
  access_policy: 'Política de acceso y confidencialidad',
  retention: 'Retención documental',
  custody_notes: 'Observaciones de custodia',
  ips_contract_summary: 'Resumen de IPS, contrato y custodia',
  matrix_summary: 'Resumen de la matriz',
};

const RESPONSIBLE_ORDER = [
  'full_name',
  'responsible_name',
  'document_number',
  'position_name',
  'designation_date',
  'license_number',
  'license_expires_at',
  'course_date',
  'course_expires_at',
  'act_file_path',
  'license_file_path',
  'course_file_path',
  'change_reason',
  'change_notes',
  'notes',
];

const MATRIX_ORDER = [
  'risk_count',
  'control_count',
  'participants',
  'matrix_date',
  'update_date',
  'areas_covered',
  'findings',
  'source',
  'auto_synced_at',
];

function humanize(key: string): string {
  const label = key.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function isFileKey(key: string): boolean {
  return (
    key.endsWith('_file_path') ||
    key.endsWith('_document_path') ||
    key.endsWith('_path') ||
    key === 'file_path'
  );
}

function isDateKey(key: string): boolean {
  return (
    key.endsWith('_date') ||
    key.endsWith('_at') ||
    key === 'date' ||
    key === 'signed_date' ||
    key === 'due_date' ||
    key === 'start_date' ||
    key === 'end_date'
  );
}

function fileNameFromPath(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

function formatValue(value: unknown, depth = 0): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    if (value.every((item) => typeof item !== 'object' || item === null)) {
      return value.map((item) => String(item)).join(' · ');
    }
    return `${value.length} registro(s)`;
  }
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (typeof value === 'object' && value !== null) {
    if (depth >= 1) return 'Datos estructurados';
    const entries = Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined && item !== '')
      .slice(0, 8)
      .map(([key, item]) => `${humanize(key)}: ${formatValue(item, depth + 1)}`);
    return entries.length > 0 ? entries.join(' · ') : 'Datos estructurados';
  }
  return String(value);
}

function safeDateTime(value: string): string {
  try {
    return formatDateTime(value);
  } catch {
    return value;
  }
}

/**
 * Convierte el payload técnico de un estándar en campos legibles. Prioriza la
 * ficha del responsable SST y usa el esquema del estándar para los demás.
 */
export function buildPayloadFields(
  payload: Record<string, unknown> | null | undefined,
  fieldSchema: Array<{ key: string; label: string; type: string }> = [],
): PayloadField[] {
  if (!payload || typeof payload !== 'object') return [];
  const schemaByKey = new Map(fieldSchema.map((field) => [field.key, field]));
  const keys = Object.keys(payload);
  const preferredOrder =
    payload.source === 'gtc45' || 'risk_count' in payload
      ? MATRIX_ORDER
      : RESPONSIBLE_ORDER;
  const orderedKeys = [
    ...preferredOrder.filter((key) => key in payload),
    ...keys
      .filter((key) => !preferredOrder.includes(key))
      .sort((a, b) => a.localeCompare(b)),
  ];

  const fields: PayloadField[] = [];
  const seen = new Set<string>();
  for (const key of orderedKeys) {
    if (HIDDEN_KEYS.has(key)) continue;
    const raw = payload[key];
    if (raw === null || raw === undefined || raw === '') continue;
    if (Array.isArray(raw) && raw.length === 0) continue;

    const schema = schemaByKey.get(key);
    const label = schema?.label ?? COMMON_LABELS[key] ?? humanize(key);
    const file = isFileKey(key);
    const date = !file && (schema?.type === 'date' || isDateKey(key));
    const rawText = VALUE_LABELS[String(raw)] ?? formatValue(raw);
    const long =
      !file &&
      !date &&
      (schema?.type === 'textarea' ||
        key === 'findings' ||
        key === 'notes' ||
        key.endsWith('_notes') ||
        key === 'contract_object' ||
        key === 'change_notes' ||
        rawText.length > 120);
    const kind: PayloadFieldKind = file
      ? 'file'
      : date
        ? 'date'
        : long
          ? 'long'
          : 'text';
    const timestamp =
      typeof raw === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw);
    const value = timestamp
      ? safeDateTime(String(raw))
      : date
        ? formatDateOnly(String(raw))
        : rawText;
    const displayValue = file ? fileNameFromPath(String(raw)) : value;
    const dedupeKey = `${label}::${displayValue}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    fields.push({
      key,
      label,
      value,
      displayValue,
      kind,
      filePath: file ? String(raw) : undefined,
    });
  }
  return fields;
}

export function payloadFileBucket(
  path: string,
): 'sst-evidence' | 'employee-documents' {
  return path.includes('/standards/') ? 'sst-evidence' : 'employee-documents';
}
