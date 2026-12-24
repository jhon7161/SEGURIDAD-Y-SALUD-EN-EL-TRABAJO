import type { SstMatrixColumn, SstMatrixRow } from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';

export interface ProfileCustomColumn {
  id: string;
  label: string;
}

export interface ProfileInfoRow {
  id: string;
  position: string;
  tasks: string;
  environment: string;
  risks: string;
  epp: string;
  restrictions: string;
  doctor: string;
  sent_date: string;
  evidence: string;
  evidence_path: string;
  evidence_name: string;
  source_ref: string;
  custom: Record<string, string>;
}

export interface ProfileInfoMeta {
  medicalProvider: string;
  sharedDate: string;
  observations: string;
}

export interface ProfileInfoState {
  meta: ProfileInfoMeta;
  rows: ProfileInfoRow[];
  customColumns: ProfileCustomColumn[];
}

function textValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

export function newProfileInfoRow(): ProfileInfoRow {
  return {
    id: newMatrixRowId(),
    position: '',
    tasks: '',
    environment: '',
    risks: '',
    epp: '',
    restrictions: '',
    doctor: '',
    sent_date: '',
    evidence: '',
    evidence_path: '',
    evidence_name: '',
    source_ref: '',
    custom: {},
  };
}

export function loadProfileInfo(
  payload: Record<string, unknown>,
): ProfileInfoState {
  const customColumns: ProfileCustomColumn[] = Array.isArray(
    payload.profile_custom_columns,
  )
    ? (payload.profile_custom_columns as Array<Record<string, unknown>>)
        .map((column) => ({
          id: textValue(column.id),
          label: textValue(column.label),
        }))
        .filter((column) => Boolean(column.id) && Boolean(column.label))
    : [];
  const rows = Array.isArray(payload.matrix_rows)
    ? (payload.matrix_rows as SstMatrixRow[]).map((row, index) => {
        const cells = row.cells ?? {};
        const custom: Record<string, string> = {};
        for (const column of customColumns) {
          custom[column.id] = textValue(cells[`custom_${column.id}`]);
        }
        return {
          id: row.id || `profile-${index}`,
          position: textValue(cells.position),
          tasks: textValue(cells.tasks),
          environment: textValue(cells.environment),
          risks: textValue(cells.risks),
          epp: textValue(cells.epp),
          restrictions: textValue(cells.restrictions),
          doctor: textValue(cells.doctor),
          sent_date: textValue(cells.sent_date),
          evidence: textValue(cells.evidence),
          evidence_path: textValue(cells.evidence_path),
          evidence_name: textValue(cells.evidence_name),
          source_ref: row.source_ref ?? textValue(cells.source_ref),
          custom,
        };
      })
    : [];
  return {
    meta: {
      medicalProvider: textValue(payload.medical_provider),
      sharedDate: textValue(payload.shared_date),
      observations: textValue(payload.observations),
    },
    rows,
    customColumns,
  };
}

export function splitProfileList(value: string): string[] {
  return [
    ...new Set(
      value
        .split(';')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function profileInfoStats(
  rows: ProfileInfoRow[],
  fallbackSentDate = '',
  fallbackProvider = '',
) {
  const providers = new Set(
    rows
      .map((row) => row.doctor.trim() || fallbackProvider.trim())
      .filter(Boolean),
  );
  return {
    total: rows.length,
    sent: rows.filter((row) => Boolean(row.sent_date || fallbackSentDate))
      .length,
    withEpp: rows.filter((row) => splitProfileList(row.epp).length > 0).length,
    withRestrictions: rows.filter((row) =>
      Boolean(row.restrictions.trim()),
    ).length,
    providers: providers.size,
    withEvidence: rows.filter(
      (row) => Boolean(row.evidence.trim()) || Boolean(row.evidence_path),
    ).length,
  };
}

export function buildProfileInfoPayload(
  basePayload: Record<string, unknown>,
  meta: ProfileInfoMeta,
  rows: ProfileInfoRow[],
  columns: SstMatrixColumn[],
  customColumns: ProfileCustomColumn[],
): Record<string, unknown> {
  const extraColumns: SstMatrixColumn[] = customColumns.map((column) => ({
    key: `custom_${column.id}`,
    label: column.label,
    type: 'text',
    width: 180,
  }));
  const matrixRows: SstMatrixRow[] = rows.map((row) => ({
    id: row.id,
    source_ref: row.source_ref || null,
    cells: {
      position: row.position,
      tasks: row.tasks,
      environment: row.environment,
      risks: row.risks,
      epp: row.epp,
      restrictions: row.restrictions,
      doctor: row.doctor,
      sent_date: row.sent_date,
      evidence: row.evidence,
      evidence_path: row.evidence_path,
      evidence_name: row.evidence_name,
      ...Object.fromEntries(
        customColumns.map((column) => [
          `custom_${column.id}`,
          row.custom[column.id] ?? '',
        ]),
      ),
    },
    attachment: row.evidence_path
      ? {
          path: row.evidence_path,
          name: row.evidence_name || 'Evidencia del perfil',
        }
      : null,
  }));
  const providers = Array.from(
    new Set(rows.map((row) => row.doctor.trim()).filter(Boolean)),
  );
  const sentDates = Array.from(
    new Set(rows.map((row) => row.sent_date).filter(Boolean)),
  ).sort();
  const medicalProvider =
    meta.medicalProvider.trim() || providers.join(', ');
  const sharedDate = meta.sharedDate || sentDates[sentDates.length - 1] || '';
  return {
    ...basePayload,
    medical_provider: medicalProvider,
    shared_date: sharedDate,
    observations: meta.observations.trim(),
    profiles_shared: rows.length,
    profile_custom_columns: customColumns,
    matrix_columns: [...columns, ...extraColumns],
    matrix_rows: matrixRows,
    matrix_summary: `${rows.length} perfil(es) de cargo con tareas, medio, riesgos, EPP y recomendaciones enviados a ${medicalProvider || 'la IPS o médico ocupacional'}.`,
  };
}

export function validateProfileInfo(
  meta: ProfileInfoMeta,
  rows: ProfileInfoRow[],
): string[] {
  const errors: string[] = [];
  if (!meta.medicalProvider.trim()) {
    errors.push('Escribe el médico o IPS que recibe los perfiles.');
  }
  if (!meta.sharedDate) {
    errors.push('Registra la fecha de envío de los perfiles.');
  }
  if (rows.length === 0) {
    errors.push('Agrega al menos un perfil de cargo.');
  }
  const incomplete = rows.filter((row) => !row.position.trim());
  if (incomplete.length > 0) {
    errors.push(`${incomplete.length} perfil(es) no tienen cargo.`);
  }
  return errors;
}
