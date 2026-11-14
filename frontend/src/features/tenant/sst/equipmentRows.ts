import type { SstEquipmentEvent, SstMatrixRow } from '../../api/tenantApi';

const INSPECTION_STATUS: Record<string, string> = {
  ok: 'Cerrada',
  with_findings: 'En ejecución',
  critical: 'Abierta',
  not_applicable: 'Cerrada',
};

export function buildEquipmentInspectionRows(
  events: SstEquipmentEvent[],
): SstMatrixRow[] {
  return events
    .filter((event) => event.kind === 'inspection')
    .map((event) => ({
      id: `equipment-inspection-${event.id}`,
      source_ref: `equipment-inspection:${event.id}`,
      cells: {
        inspection: `Inspección de ${event.equipment_name}`,
        area:
          event.area_name ??
          event.site_name ??
          'Sin área o sede registrada',
        inspection_date: event.event_date,
        inspector: event.inspector_name ?? 'SST',
        findings: event.findings ?? '',
        actions: event.actions ?? '',
        status: INSPECTION_STATUS[event.result ?? ''] ?? 'Abierta',
        evidence: event.evidence_name ?? 'Registro de inspección',
      },
      attachment: event.evidence_path
        ? {
            path: event.evidence_path,
            name: event.evidence_name ?? 'Evidencia de inspección.pdf',
          }
        : null,
    }));
}

export function buildEquipmentMaintenanceRows(
  events: SstEquipmentEvent[],
): SstMatrixRow[] {
  return events
    .filter((event) => event.kind === 'maintenance')
    .map((event) => {
      const maintenanceType =
        typeof event.metadata?.maintenance_type === 'string'
          ? event.metadata.maintenance_type
          : 'Preventivo';
      return {
        id: `equipment-maintenance-${event.id}`,
        source_ref: `equipment-maintenance:${event.id}`,
        cells: {
          equipment: event.equipment_name,
          maintenance_type: maintenanceType,
          maintenance_date: event.event_date,
          provider: event.provider ?? 'SST',
          next_date: event.next_date ?? '',
          findings: event.findings ?? '',
          evidence: event.evidence_name ?? 'Registro de mantenimiento',
        },
        attachment: event.evidence_path
          ? {
              path: event.evidence_path,
              name: event.evidence_name ?? 'Evidencia de mantenimiento.pdf',
            }
          : null,
      };
    });
}
