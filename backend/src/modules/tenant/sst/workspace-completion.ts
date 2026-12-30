import { z } from 'zod';
import { AppError } from '../../../lib/errors.js';

const text = z.string().trim().min(1);
const custody = z.object({
  ips_name: text,
  contract_number: text,
  contract_start_date: z.iso.date(),
  contract_end_date: z.union([z.iso.date(), z.literal('')]).nullish(),
  custodian: text,
  agreement_date: z.iso.date(),
  storage_location: text,
  access_policy: text,
});

function hasValue(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'boolean' || typeof value === 'number') return true;
  if (Array.isArray(value)) return value.length > 0;
  return Boolean(value && typeof value === 'object' && Object.keys(value).length > 0);
}

function hasRow(rows: unknown): boolean {
  return Array.isArray(rows) && rows.some(row => {
    const cells: unknown = row?.cells;
    return cells && typeof cells === 'object' && !Array.isArray(cells)
      && Object.values(cells).some(value =>
        ['string', 'number', 'boolean'].includes(typeof value) && hasValue(value));
  });
}

const metadata = new Set(['responsible_name', 'matrix_columns', 'matrix_summary', 'matrix_rows']);

// Las matrices flexibles no tienen campos escalares obligatorios. Por sí solos
// los metadatos, el encabezado o una lista de filas en blanco no acreditan avance.
export function hasRecordData(payload: Record<string, unknown>): boolean {
  return hasRow(payload.matrix_rows) ||
    Object.entries(payload).some(([key, value]) => !metadata.has(key) && hasValue(value));
}

export function assertRecordContent(code: string, payload: Record<string, unknown>) {
  // 3.1.5 admite el registro de custodia sin filas en la matriz auxiliar.
  if (code === '3.1.5') {
    const registration = custody.safeParse(payload);
    if (!registration.success) {
      throw new AppError('bad_request', 'Completa los datos de IPS, contrato y custodia con fechas válidas.', 400);
    }
    const { contract_start_date, contract_end_date } = registration.data;
    if (contract_end_date && contract_end_date < contract_start_date) {
      throw new AppError('bad_request', 'La fecha de terminación del contrato no puede ser anterior a la fecha de inicio.', 400);
    }
    return;
  }
  if ('matrix_rows' in payload && !hasRow(payload.matrix_rows)) {
    throw new AppError('bad_request', 'Agrega al menos una fila con datos antes de marcar completo.', 400);
  }
  if (!hasRecordData(payload)) {
    throw new AppError('bad_request', 'Diligencia la ficha antes de marcarla como completa o verificada.', 400);
  }
}
