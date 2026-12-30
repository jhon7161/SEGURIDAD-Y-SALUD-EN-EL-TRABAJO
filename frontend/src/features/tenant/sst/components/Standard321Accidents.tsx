import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { OpenFileButton } from '../../OpenFileButton';
import { formatDate } from '../../../../lib/format';
import {
  useGetSstManagementRecordsQuery,
  useGetSstStandardEvidenceQuery,
  type SstMatrixRow,
  type SstStandardEvidence,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import type { StandardComponentProps } from '../standardComponentTypes';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import {
  AtelInvestigationsPanel,
  buildAtelReportRows,
} from './AtelInvestigationsPanel';

function evidenceKind(item: SstStandardEvidence): 'FURAT' | 'FUREL' | 'Otro' {
  const text = `${item.title} ${item.notes ?? ''} ${item.file_name ?? ''}`.toLowerCase();
  if (text.includes('furat')) return 'FURAT';
  if (text.includes('furel')) return 'FUREL';
  return 'Otro';
}

export function Standard321Accidents({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const template = getStandardMatrixTemplate('3.2.1');
  const { data, isLoading, isError } = useGetSstStandardEvidenceQuery({
    standard_code: '3.2.1',
  });
  const { data: investigationData } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
    standard_code: '3.2.1',
  });
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'todos' | 'FURAT' | 'FUREL'>(
    'todos',
  );

  const evidence = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.items ?? [])
      .filter((item) => {
        if (kindFilter !== 'todos' && evidenceKind(item) !== kindFilter) {
          return false;
        }
        if (!term) return true;
        return `${item.title} ${item.notes ?? ''} ${item.file_name ?? ''}`
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data?.items, kindFilter, search]);

  const investigationRecords = useMemo(
    () =>
      (investigationData?.items ?? []).filter((record) =>
        record.standard_codes.includes('3.2.1'),
      ),
    [investigationData?.items],
  );

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    const investigationRows = buildAtelReportRows(investigationRecords);
    const investigationIds = new Set(investigationRecords.map((item) => item.id));
    const seenKeys = new Set(
      investigationRows.map(
        (row) =>
          `${String(row.cells.event_date ?? '')}|${String(row.cells.event_type ?? '')}|${String(row.cells.worker ?? '').trim().toLowerCase()}`,
      ),
    );
    const seenSources = new Set<string>();
    const evidenceRows: SstMatrixRow[] = [];
    for (const item of (data?.items ?? [])
      .filter((entry) => evidenceKind(entry) !== 'Otro')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const kind = evidenceKind(item);
      const eventDate = item.signed_date ?? item.created_at.slice(0, 10);
      const eventType = kind === 'FURAT' ? 'AT' : 'EL';
      const sourceId = item.source_id?.trim();
      if (sourceId) {
        if (investigationIds.has(sourceId) || seenSources.has(sourceId)) {
          continue;
        }
        seenSources.add(sourceId);
      }
      const worker = item.entity_name ?? 'Trabajador';
      const eventKey = `${eventDate}|${eventType}|${worker.trim().toLowerCase()}`;
      if (seenKeys.has(eventKey)) continue;
      seenKeys.add(eventKey);
      evidenceRows.push({
        id: `evidence-${item.id}`,
        source_ref: `evidence:${item.id}`,
        cells: {
          event_date: eventDate,
          event_type: eventType,
          worker,
          report_date: item.created_at.slice(0, 10),
          arl_report_number: item.notes ?? '',
          furat_reference: kind === 'FURAT' ? item.title : '',
          furel_reference: kind === 'FUREL' ? item.title : '',
          notes: `${item.title}${item.notes ? ` · ${item.notes}` : ''}`,
        },
      });
    }
    return [...investigationRows, ...evidenceRows];
  }, [data?.items, investigationRecords]);

  if (!template) return null;

  const footerContent = (
    <div className="furat-panel">
      <div className="form-section-heading">
        <h4>Soportes FURAT y FUREL</h4>
        <p>
          Los PDF cargados en evidencias se incorporan automáticamente a la
          matriz como eventos del trabajador. Revisa la fecha, el tipo y el
          número de reporte antes de guardar. Escribe FURAT o FUREL en el título
          de la evidencia y el nombre del trabajador para encontrarlo después.
        </p>
      </div>
      <div className="form-grid form-grid--two">
        <label className="field">
          <span>Buscar por trabajador o archivo</span>
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Ej.: Camila, FURAT o ARL-2026-001"
          />
        </label>
        <label className="field">
          <span>Tipo de soporte</span>
          <select
            className="input"
            value={kindFilter}
            onChange={(event) =>
              setKindFilter(event.target.value as 'todos' | 'FURAT' | 'FUREL')
            }
          >
            <option value="todos">FURAT y FUREL</option>
            <option value="FURAT">Solo FURAT</option>
            <option value="FUREL">Solo FUREL</option>
          </select>
        </label>
      </div>

      {isLoading && <p className="table-secondary">Cargando soportes…</p>}
      {isError && (
        <Alert tone="error">
          No se pudieron cargar las evidencias del estándar.
        </Alert>
      )}
      {!isLoading && evidence.length === 0 && (
        <Alert tone="info">
          No hay PDF de FURAT o FUREL con ese criterio. Carga el soporte en la
          sección de evidencias del estándar.
        </Alert>
      )}
      {evidence.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Evidencia</th>
                <th>Trabajador / referencia</th>
                <th>Fecha de firma</th>
                <th>Archivo</th>
              </tr>
            </thead>
            <tbody>
              {evidence.map((item) => (
                <tr key={item.id}>
                  <td>{evidenceKind(item)}</td>
                  <td>
                    <div className="table-primary">{item.title}</div>
                    <div className="table-secondary">
                      {item.notes ?? 'Sin notas'}
                    </div>
                  </td>
                  <td>{item.entity_name ?? 'Sin referencia'}</td>
                  <td>{formatDate(item.signed_date)}</td>
                  <td>
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={item.file_path}
                      label="Abrir PDF"
                    />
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
      workspace={workspace}
      canManage={canManage}
      onChanged={onChanged}
      template={template}
      headerContent={
        <>
          <AtelInvestigationsPanel
            standardCode="3.2.1"
            canManage={canManage && workspace.can_edit}
          />
          <p className="table-secondary">
            El análisis estadístico de AT/EL (eventos por mes, trimestre o
            semestre y comparación entre años) está en{' '}
            <Link
              to={`/app/sst?seccion=mediciones&year=${workspace.year}#analisis-atel`}
              className="sst-standard-link"
            >
              Indicadores · Análisis estadístico de AT/EL
            </Link>
            .
          </p>
        </>
      }
      footerContent={footerContent}
      seedRows={seedRows}
      seedLabel="los soportes FURAT/FUREL y las investigaciones AT/EL"
    />
  );
}
