import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import { OpenFileButton } from '../../OpenFileButton';
import {
  useGetSstManagementRecordsQuery,
  type SstManagementRecord,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { newMatrixRowId } from '../matrices/matrixUtils';

const STATUS_LABELS: Record<string, string> = {
  planned: 'Abierta',
  in_progress: 'En ejecución',
  completed: 'Cerrada',
  verified: 'Cerrada',
  cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<string, string> = {
  Abierta: 'badge--self-pending',
  'En ejecución': 'badge--self-partial',
  Cerrada: 'badge--self-compliant',
  Cancelada: 'badge--self-na',
};

const EVENT_LABELS: Record<string, string> = {
  AT: 'Accidente de trabajo',
  EL: 'Enfermedad laboral',
  Incidente: 'Incidente',
};

function recordEventType(record: SstManagementRecord): 'AT' | 'EL' | 'Incidente' {
  const metadataType = record.metadata?.event_type;
  if (
    metadataType === 'AT' ||
    metadataType === 'EL' ||
    metadataType === 'Incidente'
  ) {
    return metadataType;
  }
  const text = `${record.title} ${record.description ?? ''}`.toLowerCase();
  if (/enfermedad|furel/.test(text)) return 'EL';
  if (/incidente/.test(text)) return 'Incidente';
  return 'AT';
}

function metaText(record: SstManagementRecord, key: string): string {
  const value = record.metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function daysBetween(start: string | null, end: string): number | null {
  if (!start) return null;
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return null;
  }
  return Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000);
}

export function buildAtelRows(records: SstManagementRecord[]): SstMatrixRow[] {
  return records.map((record) => {
    const eventType = recordEventType(record);
    return {
      id: newMatrixRowId(),
      source_ref: `atel:${record.id}`,
      cells: {
        event_date: record.start_date ?? record.created_at.slice(0, 10),
        event_type: eventType,
        description: record.description ?? record.title,
        causes: metaText(record, 'causes'),
        actions: metaText(record, 'actions'),
        copasst: metaText(record, 'copasst'),
        responsible:
          record.employee_name ?? record.user_name ?? 'Responsable SST',
        status: STATUS_LABELS[record.status] ?? 'Abierta',
        evidence: record.evidence_name ?? 'Informe de investigación',
      },
      attachment: record.evidence_path
        ? {
            path: record.evidence_path,
            name: record.evidence_name ?? 'Investigación.pdf',
          }
        : null,
    };
  });
}

export function buildAtelReportRows(
  records: SstManagementRecord[],
): SstMatrixRow[] {
  return records.map((record) => {
    const eventType = recordEventType(record);
    const eventDate = record.start_date ?? record.created_at.slice(0, 10);
    return {
      id: newMatrixRowId(),
      source_ref: `atel:${record.id}`,
      cells: {
        event_date: eventDate,
        event_type: eventType,
        worker:
          record.employee_name ?? record.user_name ?? 'Trabajador sin asignar',
        report_date: record.signed_date ?? record.created_at.slice(0, 10),
        arl_report_number:
          metaText(record, 'arl_report_number') ||
          metaText(record, 'report_number'),
        furat_reference: eventType === 'AT' ? record.title : '',
        furel_reference: eventType === 'EL' ? record.title : '',
        notes: [
          record.description,
          metaText(record, 'causes') && `Causas: ${metaText(record, 'causes')}`,
          metaText(record, 'actions') &&
            `Acciones: ${metaText(record, 'actions')}`,
        ]
          .filter(Boolean)
          .join(' · '),
      },
      attachment: record.evidence_path
        ? {
            path: record.evidence_path,
            name: record.evidence_name ?? 'Investigación.pdf',
          }
        : null,
    };
  });
}

export function AtelInvestigationsPanel({
  standardCode,
}: {
  standardCode: '3.2.1' | '3.2.2';
}) {
  const { data, isLoading, isError } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
    standard_code: standardCode,
  });
  const records = (data?.items ?? []).filter((record) =>
    record.standard_codes.includes(standardCode),
  );

  return (
    <div className="form-section atel-investigations">
      <div className="form-section-heading">
        <div>
          <span className="module-chip">SST · AT/EL</span>
          <h4>Investigaciones cargadas por el usuario</h4>
          <p>
            Las investigaciones de accidentes, enfermedades laborales e
            incidentes se cargan en <strong>Planes y mejora → AT/EL</strong> con
            el colaborador o usuario responsable. Aquí se consultan y alimentan
            el estándar automáticamente.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to={`/app/sst/mejora?type=atel&standard=${standardCode}&new=1`}
            className="button button--primary button--small"
          >
            Cargar o editar investigación
          </Link>
        </div>
      </div>

      {isLoading && <p className="table-secondary">Cargando investigaciones…</p>}
      {isError && (
        <Alert tone="error">
          No se pudieron cargar las investigaciones AT/EL.
        </Alert>
      )}
      {!isLoading && !isError && records.length === 0 && (
        <Alert tone="info">
          Aún no hay investigaciones AT/EL cargadas para este estándar. Crea el
          registro en <strong>Planes y mejora → AT/EL</strong> y adjunta el
          informe; aparecerá aquí automáticamente.
        </Alert>
      )}

      {records.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Trabajador / usuario</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Investigación</th>
                <th>Informe</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const eventType = recordEventType(record);
                const causes = metaText(record, 'causes');
                const actions = metaText(record, 'actions');
                const copasst = metaText(record, 'copasst');
                const arlReport = metaText(record, 'arl_report_number');
                const investigationDate = metaText(record, 'investigation_date');
                const severity = metaText(record, 'severity');
                const diagnosis = metaText(record, 'diagnosis');
                const lostDays =
                  typeof record.metadata?.lost_days === 'number'
                    ? record.metadata.lost_days
                    : null;
                const investigationDays = investigationDate
                  ? daysBetween(record.start_date, investigationDate)
                  : null;
                return (
                  <tr key={record.id}>
                    <td>
                      <div className="table-primary">{record.title}</div>
                      <span className="badge badge--sst">
                        {EVENT_LABELS[eventType]}
                      </span>
                    </td>
                    <td>
                      {record.employee_name ??
                        record.user_name ??
                        'Sin responsable'}
                    </td>
                    <td>{formatDateOnly(record.start_date)}</td>
                    <td>
                      <span
                        className={`badge ${
                          STATUS_CLASSES[
                            STATUS_LABELS[record.status] ?? 'Abierta'
                          ] ?? 'badge--self-pending'
                        }`}
                      >
                        {STATUS_LABELS[record.status] ?? record.status}
                      </span>
                    </td>
                    <td>
                      <details>
                        <summary>Ver investigación</summary>
                        <p>{record.description ?? 'Sin descripción.'}</p>
                        {arlReport && (
                          <p>
                            <strong>Reporte a la ARL:</strong> {arlReport}
                          </p>
                        )}
                        {investigationDate && (
                          <p>
                            <strong>Fecha de investigación:</strong>{' '}
                            {formatDateOnly(investigationDate)}
                            {investigationDays !== null && (
                              <span
                                className={
                                  investigationDays > 15 ||
                                  investigationDays < 0
                                    ? 'badge badge--self-non-compliant'
                                    : 'badge badge--self-compliant'
                                }
                                style={{ marginLeft: 6 }}
                              >
                                {investigationDays < 0
                                  ? 'Fecha de investigación anterior al evento'
                                  : investigationDays > 15
                                    ? `Extemporánea (${investigationDays} días)`
                                    : `Dentro del término (${investigationDays} días)`}
                              </span>
                            )}
                          </p>
                        )}
                        {severity && (
                          <p>
                            <strong>Severidad:</strong> {severity}
                            {lostDays !== null
                              ? ` · ${lostDays} día(s) perdido(s)`
                              : ''}
                          </p>
                        )}
                        {diagnosis && (
                          <p>
                            <strong>Diagnóstico o lesión:</strong> {diagnosis}
                          </p>
                        )}
                        {causes && <p><strong>Causas:</strong> {causes}</p>}
                        {actions && <p><strong>Acciones:</strong> {actions}</p>}
                        {copasst && <p><strong>COPASST:</strong> {copasst}</p>}
                      </details>
                    </td>
                    <td>
                      {record.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={record.evidence_path}
                          label="Abrir informe"
                        />
                      ) : (
                        <span className="table-secondary">Sin PDF</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
