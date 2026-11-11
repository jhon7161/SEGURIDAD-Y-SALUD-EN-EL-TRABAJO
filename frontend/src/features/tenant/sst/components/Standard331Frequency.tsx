import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstManagementRecordsQuery,
  useGetSstMonthlyHoursQuery,
  useGetSstStandardEvidenceQuery,
  useGetSstStandardWorkspaceQuery,
  useGetSstYearHoursQuery,
  type SstMatrixColumn,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { FlexibleMatrixGrid } from '../matrices/FlexibleMatrixGrid';
import { MatrixColumnDialog } from '../matrices/MatrixColumnDialog';
import {
  downloadMatrixCsv,
  newMatrixRowId,
} from '../matrices/matrixUtils';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, (value ?? 1) - 1, 1));
}

function matrixFromPayload(
  payload: Record<string, unknown>,
  template: NonNullable<ReturnType<typeof getStandardMatrixTemplate>>,
): { columns: SstMatrixColumn[]; rows: SstMatrixRow[] } {
  const storedColumns = payload.matrix_columns;
  const storedRows = payload.matrix_rows;
  return {
    columns:
      Array.isArray(storedColumns) && storedColumns.length > 0
        ? (storedColumns as SstMatrixColumn[])
        : template.columns,
    rows: Array.isArray(storedRows) ? (storedRows as SstMatrixRow[]) : [],
  };
}

export function Standard331Frequency({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const template = getStandardMatrixTemplate('3.3.1');
  const form = useStandardRecordForm(workspace, onChanged);
  const { uploadPdf } = useStandardEvidenceUpload();
  const [columns, setColumns] = useState<SstMatrixColumn[]>(
    () => (template ? matrixFromPayload(form.payload, template).columns : []),
  );
  const [rows, setRows] = useState<SstMatrixRow[]>(
    () => (template ? matrixFromPayload(form.payload, template).rows : []),
  );
  const [month, setMonth] = useState(currentMonth());
  const { data: monthlyHours, isFetching: loadingHours } =
    useGetSstMonthlyHoursQuery({ month });
  const { data: yearHours } = useGetSstYearHoursQuery({
    year: workspace.year,
  });
  const { data: accidentWorkspace } = useGetSstStandardWorkspaceQuery({
    code: '3.2.1',
    year: workspace.year,
  });
  const { data: accidentEvidence } = useGetSstStandardEvidenceQuery({
    standard_code: '3.2.1',
  });
  const { data: atelRecords } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
  });
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<SstMatrixColumn | null>(
    null,
  );
  const lastLoaded = useRef<string | null>(null);
  const canEdit = canManage && workspace.can_edit;

  useEffect(() => {
    if (!template) return;
    const key = workspace.record?.updated_at ?? 'new';
    if (lastLoaded.current === key) return;
    lastLoaded.current = key;
    const loaded = matrixFromPayload(workspace.record?.payload ?? {}, template);
    setColumns(loaded.columns);
    setRows(loaded.rows);
    setDirty(false);
  }, [template, workspace.record?.payload, workspace.record?.updated_at]);

  const handleGridChange = useCallback(
    (nextColumns: SstMatrixColumn[], nextRows: SstMatrixRow[]) => {
      setColumns(nextColumns);
      setRows(nextRows);
      setDirty(true);
      setNotice(null);
    },
    [],
  );

  const accidentsByMonth = useMemo(() => {
    const result: Record<string, number> = {};
    const seen = new Set<string>();
    const add = (date: string, worker: string) => {
      if (!date) return;
      const month = date.slice(0, 7);
      const day = date.slice(0, 10);
      const key = `${day}:${worker}`;
      if (seen.has(key)) return;
      seen.add(key);
      result[month] = (result[month] ?? 0) + 1;
    };
    for (const item of accidentEvidence?.items ?? []) {
      const text = `${item.title} ${item.notes ?? ''}`.toLowerCase();
      if (!text.includes('furat')) continue;
      const date = item.signed_date ?? item.created_at;
      add(date, item.entity_name ?? item.id);
    }
    for (const record of atelRecords?.items ?? []) {
      const eventType = String(record.metadata?.event_type ?? '').toLowerCase();
      const text = `${record.title} ${record.description ?? ''}`.toLowerCase();
      const isAccident =
        eventType === 'at' ||
        (!eventType && !/enfermedad|furel|incidente/.test(text));
      if (!isAccident) continue;
      const date = record.start_date ?? record.created_at;
      add(date, record.employee_name ?? record.user_name ?? record.id);
    }
    const storedRows = accidentWorkspace?.record?.payload?.matrix_rows;
    if (Array.isArray(storedRows)) {
      for (const row of storedRows as SstMatrixRow[]) {
        if (String(row.cells.event_type ?? '') !== 'AT') continue;
        const date = String(row.cells.event_date ?? '');
        if (!date) continue;
        add(date, String(row.cells.worker ?? row.id));
      }
    }
    return result;
  }, [
    accidentEvidence?.items,
    accidentWorkspace?.record?.payload,
    atelRecords?.items,
  ]);

  function loadExample() {
    if (!template) return;
    setRows(
      template.exampleRows.map((cells) => ({
        id: newMatrixRowId(),
        cells,
        source_ref: null,
      })),
    );
    setDirty(true);
    setNotice('Ejemplo cargado. Ajusta los datos con la empresa.');
  }

  function addMonthRow() {
    if (!monthlyHours && !yearHours) return;
    const annualHours = yearHours?.months.find((item) => item.month === month);
    const hours = monthlyHours?.total_hours ?? annualHours?.total_hours ?? 0;
    const accidents = accidentsByMonth[month] ?? 0;
    const workers = monthlyHours?.workers ?? annualHours?.workers ?? 0;
    const label = monthLabel(month);
    const newRow: SstMatrixRow = {
      id: newMatrixRowId(),
      cells: {
        period: label,
        workers,
        work_hours: hours,
        accidents,
        goal: 5,
        analysis: `Trabajadores tomados del cuadro de turnos: ${workers}; AT reportados en 3.2.1: ${accidents}. Horas programadas de referencia: ${hours} h.`,
      },
      source_ref: `shifts:${month}`,
    };
    const existing = rows.findIndex((row) => row.cells.period === label);
    setRows((current) =>
      existing >= 0
        ? current.map((row, index) =>
            index === existing
              ? {
                  ...row,
                  cells: {
                    ...row.cells,
                    workers,
                    work_hours: hours,
                    accidents,
                    analysis: newRow.cells.analysis,
                  },
                }
              : row,
          )
        : [...current, newRow],
    );
    setDirty(true);
    setNotice(
      existing >= 0
        ? 'Trabajadores y accidentes del mes actualizados en la fila existente.'
        : 'Fila agregada con los trabajadores del cuadro de turnos y los AT de 3.2.1.',
    );
  }

  function loadYearRows() {
    if (!yearHours) return;
    const monthsWithData = yearHours.months.filter(
      (item) =>
        item.workers > 0 ||
        item.total_hours > 0 ||
        (accidentsByMonth[item.month] ?? 0) > 0,
    );
    if (monthsWithData.length === 0) {
      setNotice('No hay trabajadores de turnos ni AT reportados para el año.');
      return;
    }
    const newRows = monthsWithData.map((item) => ({
      id: newMatrixRowId(),
      source_ref: `shifts:${item.month}`,
      cells: {
        period: monthLabel(item.month),
        workers: item.workers,
        work_hours: item.total_hours,
        accidents: accidentsByMonth[item.month] ?? 0,
        goal: 5,
        analysis: `Trabajadores del cuadro de turnos: ${item.workers}; turnos: ${item.shifts}; AT reportados en 3.2.1: ${accidentsByMonth[item.month] ?? 0}.`,
      },
    }));
    setRows((current) => {
      const next = [...current];
      for (const newRow of newRows) {
        const index = next.findIndex(
          (row) => row.cells.period === newRow.cells.period,
        );
        if (index >= 0) {
          next[index] = {
            ...next[index],
            cells: {
              ...next[index].cells,
              workers: newRow.cells.workers,
              work_hours: newRow.cells.work_hours,
              accidents: newRow.cells.accidents,
              analysis: newRow.cells.analysis,
            },
          };
        } else {
          next.push(newRow);
        }
      }
      return next;
    });
    setDirty(true);
    setNotice(
      `Se cargaron ${newRows.length} mes(es) desde el cuadro de turnos y el reporte 3.2.1.`,
    );
  }

  function saveColumn(column: SstMatrixColumn) {
    if (editingColumn) {
      setColumns((current) =>
        current.map((item) => (item.key === editingColumn.key ? column : item)),
      );
    } else {
      setColumns((current) => [...current, column]);
      setRows((current) =>
        current.map((item) => ({
          ...item,
          cells: {
            ...item.cells,
            [column.key]: column.type === 'checkbox' ? false : null,
          },
        })),
      );
    }
    setColumnDialogOpen(false);
    setEditingColumn(null);
    setDirty(true);
  }

  const uploadAttachment = useCallback(
    async (file: File) => {
      const path = await uploadPdf(file);
      return {
        path,
        name: file.name,
        uploaded_at: new Date().toISOString(),
      };
    },
    [uploadPdf],
  );

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    const rowsWithData = rows.filter((row) =>
      Object.values(row.cells).some(
        (value) => value !== null && value !== undefined && value !== '',
      ),
    );
    if (complete && rowsWithData.length === 0) {
      setError('Agrega al menos una fila con datos antes de marcar completo.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          matrix_columns: columns,
          matrix_rows: rows,
          matrix_summary: `${rowsWithData.length} periodo(s) de accidentalidad registrados.`,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setDirty(false);
      setNotice(
        complete
          ? 'Indicador de frecuencia guardado como completo.'
          : 'Avance del indicador guardado.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  if (!template) return null;

  const selectedAnnual = yearHours?.months.find((item) => item.month === month);
  const selectedHours =
    monthlyHours?.total_hours ?? selectedAnnual?.total_hours ?? 0;
  const selectedWorkers =
    monthlyHours?.workers ?? selectedAnnual?.workers ?? 0;
  const selectedShifts = monthlyHours?.shifts ?? selectedAnnual?.shifts ?? 0;
  const selectedAccidents = accidentsByMonth[month] ?? 0;

  const shiftPanel = (
    <div className="indicator-source-panel">
      <div className="form-section-heading">
        <h4>Trabajadores y accidentes reportados</h4>
        <p>
          El número de trabajadores se toma del cuadro de turnos y los
          accidentes de trabajo del reporte 3.2.1. Puedes cargar un mes o todos
          los meses del año en la matriz.
        </p>
      </div>
      <div className="indicator-formula">
        <div>
          <span className="stat-label">Fórmula del índice de frecuencia</span>
          <strong>IF = (número de AT / número de trabajadores) × 100</strong>
        </div>
        <p className="table-secondary">
          Fórmula del artículo 30 de la Resolución 0312 de 2019. El resultado se
          calcula automáticamente en la columna «Índice de frecuencia» de la
          matriz. Los AT se cuentan desde 3.2.1 y los trabajadores desde el
          cuadro de turnos.
        </p>
      </div>
      <div className="form-grid form-grid--three">
        <label className="field">
          <span>Mes</span>
          <input
            className="input"
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
        <div className="indicator-source-panel__stats">
          <div>
            <span className="stat-label">Trabajadores del mes</span>
            <strong>{selectedWorkers}</strong>
          </div>
          <div>
            <span className="stat-label">Horas programadas (referencia)</span>
            <strong>
              {loadingHours
                ? '…'
                : selectedHours.toLocaleString('es-CO')}
            </strong>
          </div>
          <div>
            <span className="stat-label">Turnos</span>
            <strong>{selectedShifts}</strong>
          </div>
          <div>
            <span className="stat-label">AT reportados en 3.2.1</span>
            <strong>{selectedAccidents}</strong>
          </div>
        </div>
        <div className="row-actions" style={{ alignItems: 'end' }}>
          {canEdit && (
            <>
              <button
                type="button"
                className="button button--primary button--small"
                disabled={loadingHours || (!monthlyHours && !selectedAnnual)}
                onClick={addMonthRow}
              >
                Usar este mes en la matriz
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={!yearHours?.months.length}
                onClick={loadYearRows}
              >
                Cargar meses del año
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-331-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-331-title">{template.title}</h3>
          <p>{template.description}</p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para editar el indicador.
          </Alert>
        )}

        {shiftPanel}

        <div className="standard-matrix-toolbar">
          <div className="row-actions">
            {canEdit && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={loadExample}
              >
                Cargar ejemplo
              </button>
            )}
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => downloadMatrixCsv(template.title, columns, rows)}
            >
              Exportar CSV
            </button>
          </div>
          <div className="row-actions">
            {dirty && <span className="matrix-editor__dirty">Sin guardar</span>}
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={form.saving}
                  onClick={() => void save(false)}
                >
                  Guardar avance
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving}
                  onClick={() => void save(true)}
                >
                  Guardar como completo
                </button>
              </>
            )}
          </div>
        </div>

        <FlexibleMatrixGrid
          columns={columns}
          rows={rows}
          onChange={handleGridChange}
          onAddColumn={() => {
            setEditingColumn(null);
            setColumnDialogOpen(true);
          }}
          onEditColumn={(column) => {
            setEditingColumn(column);
            setColumnDialogOpen(true);
          }}
          readOnly={!canEdit}
          onUploadAttachment={canEdit ? uploadAttachment : undefined}
        />
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />

      <MatrixColumnDialog
        open={columnDialogOpen}
        columns={columns}
        editing={editingColumn}
        onClose={() => {
          setColumnDialogOpen(false);
          setEditingColumn(null);
        }}
        onSave={saveColumn}
      />
    </>
  );
}
