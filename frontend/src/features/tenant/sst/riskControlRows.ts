import type {
  SstMatrixRow,
  SstRiskControlOverview,
} from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';

const CONTROL_LABELS: Record<string, string> = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativo',
  epp: 'EPP',
};

const STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  en_ejecucion: 'En ejecución',
  verificado: 'Implementado',
  cerrado: 'Cerrado',
};

export const CONTROL_STATUS_LABELS = STATUS_LABELS;

function controlReference(control: SstRiskControlOverview): string {
  return [
    control.hazard_name,
    control.area_name,
    control.process,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function buildControlImplementationRows(
  controls: SstRiskControlOverview[],
): SstMatrixRow[] {
  return controls.map((control) => ({
    id: newMatrixRowId(),
    source_ref: `control:${control.id}`,
    cells: {
      risk: controlReference(control),
      control_type: CONTROL_LABELS[control.control_type] ?? control.control_type,
      description: control.description,
      responsible: control.responsible ?? '',
      start_date: control.created_at.slice(0, 10),
      end_date: control.due_date ?? '',
      status: STATUS_LABELS[control.status] ?? 'Pendiente',
      evidence: control.evidence_path ? 'PDF cargado en GTC 45' : '',
    },
    attachment: control.evidence_path
      ? { path: control.evidence_path, name: 'Evidencia GTC 45' }
      : null,
  }));
}

export function buildControlVerificationRows(
  controls: SstRiskControlOverview[],
): SstMatrixRow[] {
  return controls.map((control) => ({
    id: newMatrixRowId(),
    source_ref: `control:${control.id}`,
    cells: {
      control: `${controlReference(control)}: ${control.description}`,
      worker: '',
      verification_date: '',
      result: '',
      findings: [
        `Estado GTC 45: ${STATUS_LABELS[control.status] ?? control.status}`,
        control.responsible ? `Responsable: ${control.responsible}` : '',
        control.due_date ? `Vence: ${control.due_date}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      actions: control.evidence_path
        ? 'Revisar la evidencia cargada en GTC 45 con los trabajadores.'
        : 'Definir la acción de verificación con los trabajadores.',
      evidence: control.evidence_path ? 'Evidencia en GTC 45' : '',
    },
    attachment: control.evidence_path
      ? { path: control.evidence_path, name: 'Evidencia GTC 45' }
      : null,
  }));
}
