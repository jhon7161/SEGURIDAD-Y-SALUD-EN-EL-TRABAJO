import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import {
  useGetSstEquipmentEventsQuery,
  useGetSstManagementRecordsQuery,
  type SstManagementRecord,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';
import { buildEquipmentMaintenanceRows } from '../equipmentRows';
import { SstEquipmentPanel } from '../SstEquipmentPanel';

const template = getStandardMatrixTemplate('4.2.5');

const STATUS_LABELS: Record<string, string> = {
  planned: 'Programado',
  in_progress: 'En ejecución',
  completed: 'Ejecutado',
  verified: 'Verificado',
  cancelled: 'Cancelado',
};

function metaText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function maintenanceType(record: SstManagementRecord): string {
  const typed = metaText(record.metadata, 'maintenance_type');
  if (typed) return typed;
  const text = `${record.title} ${record.description ?? ''}`.toLowerCase();
  if (/correctivo|reparaci[oó]n|falla/.test(text)) return 'Correctivo';
  if (/predictivo|vibraci[oó]n|an[aá]lisis/.test(text)) return 'Predictivo';
  return 'Preventivo';
}

function daysFromToday(date: string | null): number | null {
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${date}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function Standard425(props: StandardComponentProps) {
  const { data, isLoading, isError } = useGetSstManagementRecordsQuery({
    record_type: 'mantenimiento',
    standard_code: '4.2.5',
  });
  const { data: equipmentEventsData } = useGetSstEquipmentEventsQuery({});
  const canEdit = props.canManage && props.workspace.can_edit;

  const records = useMemo(
    () =>
      (data?.items ?? [])
        .filter((record) => record.standard_codes.includes('4.2.5'))
        .sort((a, b) =>
          (a.due_date ?? a.created_at).localeCompare(
            b.due_date ?? b.created_at,
          ),
        ),
    [data?.items],
  );

  const stats = useMemo(() => {
    const preventive = records.filter(
      (record) => maintenanceType(record).toLowerCase() === 'preventivo',
    ).length;
    const corrective = records.filter(
      (record) => maintenanceType(record).toLowerCase() === 'correctivo',
    ).length;
    const upcoming = records.filter((record) => {
      const days = daysFromToday(record.due_date);
      return (
        days !== null &&
        days >= 0 &&
        days <= 30 &&
        !['completed', 'verified', 'cancelled'].includes(record.status)
      );
    }).length;
    const overdue = records.filter((record) => {
      const days = daysFromToday(record.due_date);
      return (
        days !== null &&
        days < 0 &&
        !['completed', 'verified', 'cancelled'].includes(record.status)
      );
    }).length;
    return { preventive, corrective, upcoming, overdue };
  }, [records]);

  const seedRows = useMemo<SstMatrixRow[]>(
    () =>
      records.map((record) => ({
        id: newMatrixRowId(),
        source_ref: `maintenance:${record.id}`,
        cells: {
          equipment: record.title,
          maintenance_type: maintenanceType(record),
          maintenance_date:
            record.start_date ?? record.created_at.slice(0, 10),
          provider:
            metaText(record.metadata, 'provider') ||
            record.employee_name ||
            record.user_name ||
            'Proveedor / mantenimiento',
          next_date: record.due_date ?? '',
          findings: record.description ?? '',
          evidence: record.evidence_name ?? 'Registro de mantenimiento',
        },
        attachment: record.evidence_path
          ? {
              path: record.evidence_path,
              name: record.evidence_name ?? 'Mantenimiento.pdf',
            }
          : null,
      })),
    [records],
  );

  const syncRows = useMemo(
    () => buildEquipmentMaintenanceRows(equipmentEventsData?.items ?? []),
    [equipmentEventsData?.items],
  );

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Seguridad industrial · mantenimiento periódico">
        El programa de mantenimiento se alimenta de los registros de{' '}
        <strong>Planes y mejora → Mantenimiento</strong> y de los equipos que
        registres en el panel inferior. Cada mantenimiento se agrega
        automáticamente a la matriz con su fecha, proveedor, próxima fecha y
        PDF. Si un equipo no está en la lista, usa{' '}
        <strong>+ Nuevo equipo</strong>.{' '}
        <Link to="/app/sst/mejora?type=mantenimiento&standard=4.2.5&new=1">
          Registrar mantenimiento
        </Link>
        .
      </Alert>

      <div className="row-actions" style={{ marginBottom: 12 }}>
        <Link
          to="/app/sst/operacion/epp?tab=deliver"
          className="button button--primary button--small"
        >
          Entregar EPP
        </Link>
        <Link
          to="/app/sst/operacion/epp?tab=special"
          className="button button--ghost button--small"
        >
          Inspecciones de EPP
        </Link>
        <span className="table-secondary">
          Diseñado para usarlo desde el celular: entrega, inspección y
          comprobante sin abrir los demás módulos.
        </span>
      </div>

      <div className="stats-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Registros de mantenimiento</span>
          <strong className="stat-value">{records.length}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Preventivos</span>
          <strong className="stat-value">{stats.preventive}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Correctivos</span>
          <strong className="stat-value">{stats.corrective}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Próximos 30 días</span>
          <strong className="stat-value">{stats.upcoming}</strong>
        </article>
      </div>

      {stats.overdue > 0 && (
        <Alert tone="warning" title="Mantenimientos vencidos">
          Hay {stats.overdue} mantenimiento(s) con fecha vencida y sin cierre.
          Programa la ejecución y adjunta el soporte.
        </Alert>
      )}
      {isLoading && <p className="table-secondary">Cargando mantenimientos…</p>}
      {isError && (
        <Alert tone="error">
          No se pudieron cargar los registros de mantenimiento.
        </Alert>
      )}
      {!isLoading && !isError && records.length === 0 && (
        <Alert tone="info">
          Aún no hay mantenimientos registrados. Usa{' '}
          <strong>Agregar ejemplo</strong> para ver las opciones de seguridad
          industrial o registra el primero desde Planes y mejora.
        </Alert>
      )}

      {records.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Equipo o instalación</th>
                <th>Tipo</th>
                <th>Fecha</th>
                <th>Próximo</th>
                <th>Estado</th>
                <th>Proveedor / responsable</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>{record.title}</td>
                  <td>{maintenanceType(record)}</td>
                  <td>{formatDateOnly(record.start_date)}</td>
                  <td>{formatDateOnly(record.due_date)}</td>
                  <td>
                    <span className="badge badge--none">
                      {STATUS_LABELS[record.status] ?? record.status}
                    </span>
                  </td>
                  <td>
                    {metaText(record.metadata, 'provider') ||
                      record.employee_name ||
                      record.user_name ||
                      'Sin asignar'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="los mantenimientos registrados en Planes y mejora"
      syncRows={syncRows}
      syncLabel="los mantenimientos de equipos"
      renderExtraContent={() => (
              <SstEquipmentPanel canManage={canEdit} showEppLink={false} />
            )}
    />
  );
}
