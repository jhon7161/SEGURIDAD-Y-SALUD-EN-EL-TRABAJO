import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstManagementRecordsQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('7.1.3');

const STATUS_LABELS: Record<string, string> = {
  planned: 'Abierta',
  in_progress: 'En ejecución',
  completed: 'Cerrada',
  verified: 'Cerrada',
  cancelled: 'Cerrada',
};

function metaText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : '';
}

export function Standard713(props: StandardComponentProps) {
  const { data, isLoading, isError } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
  });

  const records = useMemo(
    () =>
      (data?.items ?? []).filter(
        (record) => Boolean(metaText(record.metadata, 'actions')),
      ),
    [data?.items],
  );

  const seedRows = useMemo<SstMatrixRow[]>(
    () =>
      records.map((record) => ({
        id: newMatrixRowId(),
        source_ref: `atel-action:${record.id}`,
        cells: {
          event_date: record.start_date ?? record.created_at.slice(0, 10),
          action: metaText(record.metadata, 'actions'),
          cause: metaText(record.metadata, 'causes'),
          responsible:
            metaText(record.metadata, 'investigation_responsible') ||
            record.employee_name ||
            record.user_name ||
            'Responsable SST',
          due_date: record.due_date ?? '',
          status: STATUS_LABELS[record.status] ?? 'Abierta',
          effectiveness: 'Pendiente',
          evidence: record.evidence_name ?? 'Informe de investigación',
        },
        attachment: record.evidence_path
          ? {
              path: record.evidence_path,
              name: record.evidence_name ?? 'Investigación.pdf',
            }
          : null,
      })),
    [records],
  );

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Acciones alimentadas por las investigaciones AT/EL">
        Las acciones de mejora se toman de las investigaciones de accidentes,
        enfermedades laborales e incidentes registradas en{' '}
        <strong>Planes y mejora → AT/EL</strong>. Revisa el responsable y la
        fecha de compromiso, verifica la eficacia y guarda.{' '}
        <Link to="/app/sst/mejora?type=atel&new=1">
          Cargar una investigación
        </Link>
        .
      </Alert>
      <p className="table-secondary">
        {isLoading
          ? 'Cargando investigaciones…'
          : `${records.length} investigación(es) con acciones de mejora.`}
      </p>
      {isError && (
        <Alert tone="error">
          No se pudieron cargar las investigaciones AT/EL.
        </Alert>
      )}
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="las acciones de las investigaciones AT/EL"
    />
  );
}
