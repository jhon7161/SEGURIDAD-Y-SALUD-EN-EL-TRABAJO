import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstMonthlyHoursQuery,
  type SstMatrixColumn,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { FlexibleMatrixGrid } from '../matrices/FlexibleMatrixGrid';
import { MatrixColumnDialog } from '../matrices/MatrixColumnDialog';
import {
  downloadMatrixCsv,
  newMatrixRowId,
} from '../matrices/matrixUtils';
import { StandardExampleManager } from '../StandardExampleManager';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { buildStandardExampleOptions } from '../standardExampleCatalog';
import { getStandardMatrixTemplate, templateRows } from '../standardMatrixTemplates';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useSstIndicatorData } from '../useSstIndicatorData';
import {
  formatIndicator,
  monthLabel,
  percentage,
} from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function initialMonth(year: number): string {
  const current = currentMonth();
  return current.startsWith(`${year}-`) ? current : `${year}-01`;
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
  const indicator = useSstIndicatorData(workspace.year);
  const [columns, setColumns] = useState<SstMatrixColumn[]>(
    () => (template ? matrixFromPayload(form.payload, template).columns : []),
  );
  const [rows, setRows] = useState<SstMatrixRow[]>(
    () => (template ? matrixFromPayload(form.payload, template).rows : []),
  );
  const [month, setMonth] = useState(() => initialMonth(workspace.year));
  const { data: monthlyHours, isFetching: loadingHours } =
    useGetSstMonthlyHoursQuery({ month });
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<SstMatrixColumn | null>(
    null,
  );
  const lastLoaded = useRef<string | null>(null);
  const canEdit = canManage && workspace.can_edit;
  const accidentsByMonth = indicator.accidentsByMonth;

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

  useEffect(() => {
    setMonth(initialMonth(workspace.year));
  }, [workspace.year]);

  const handleGridChange = useCallback(
    (nextColumns: SstMatrixColumn[], nextRows: SstMatrixRow[]) => {
      setColumns(nextColumns);
      setRows(nextRows);
      setDirty(true);
      setNotice(null);
    },
    [],
  );

  const exampleOptions = useMemo(
    () =>
      template
        ? buildStandardExampleOptions(
            template.code,
            templateRows(template),
            template.columns,
          )
        : [],
    [template],
  );

  function addMonthRow() {
    if (!monthlyHours && !indicator.yearHours) return;
    const annualHours = indicator.yearHours?.find(
      (item) => item.month === month,
    );
    const hours = monthlyHours?.total_hours ?? annualHours?.total_hours ?? 0;
    const accidents = accidentsByMonth[month] ?? 0;
    const workers = monthlyHours?.workers ?? annualHours?.workers ?? 0;
    const label = monthLabel(month);
    const newRow: SstMatrixRow = {
      id: newMatrixRowId(),
      cells: {
        period: label,
        workers,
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
    const yearHours = indicator.yearHours;
    if (!yearHours) return;
    const monthsWithData = yearHours.filter(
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

  function loadAnnualResult() {
    const label = `Año ${workspace.year}`;
    const newRow: SstMatrixRow = {
      id: newMatrixRowId(),
      source_ref: `annual:${workspace.year}`,
      cells: {
        period: label,
        workers: indicator.workers,
        accidents: indicator.atEvents.length,
        goal: 5,
        analysis: `Resultado anual del artículo 30: ${indicator.atEvents.length} AT / ${indicator.workers} trabajadores = ${formatIndicator(indicator.frequency)}. Datos de 3.2.1 y de la autoevaluación.`,
      },
    };
    setRows((current) => {
      const index = current.findIndex((row) => row.cells.period === label);
      if (index < 0) return [...current, newRow];
      return current.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              cells: {
                ...row.cells,
                ...newRow.cells,
                goal: row.cells.goal ?? newRow.cells.goal,
              },
              source_ref: newRow.source_ref,
            }
          : row,
      );
    });
    setDirty(true);
    setNotice(
      'Resultado anual cargado con el número de trabajadores de la autoevaluación y los AT de 3.2.1.',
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

  const breakdown = useMemo(() => {
    const months = indicator.months.filter((item) => item.accidents > 0);
    return {
      title: 'Accidentes de trabajo por mes',
      numeratorLabel: 'AT del mes',
      denominatorLabel: 'Trabajadores del mes',
      resultLabel: 'Frecuencia del mes',
      rows: months.map((item) => {
        const workers = item.workers > 0 ? item.workers : indicator.workers;
        return {
          key: item.month,
          label: monthLabel(item.month),
          numerator: item.accidents,
          denominator: workers,
          result: percentage(item.accidents, workers),
          detail: `Resultado anual: ${formatIndicator(indicator.frequency)}.`,
        };
      }),
    };
  }, [indicator.frequency, indicator.months, indicator.workers]);

  if (!template) return null;

  const selectedAnnual = indicator.yearHours?.find(
    (item) => item.month === month,
  );
  const selectedHours =
    monthlyHours?.total_hours ?? selectedAnnual?.total_hours ?? 0;
  const selectedWorkers =
    monthlyHours?.workers ?? selectedAnnual?.workers ?? 0;
  const selectedShifts = monthlyHours?.shifts ?? selectedAnnual?.shifts ?? 0;
  const selectedAccidents = accidentsByMonth[month] ?? 0;

  const annualPanel = (
    <IndicatorMeasurementPanel
      code="3.3.1"
      periodLabel={`del año ${workspace.year}`}
      formula="IF = (número de AT / número de trabajadores) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. Los AT se toman de las investigaciones de 3.2.1 y 3.2.2; el número de trabajadores, de la autoevaluación vigente. Si la autoevaluación no tiene el dato, se usa el máximo de trabajadores del cuadro de turnos."
      numeratorLabel="Accidentes de trabajo"
      numeratorValue={indicator.atEvents.length}
      numeratorDetail={`AT reportados en ${workspace.year}; los incidentes no suman.`}
      denominatorLabel="Número de trabajadores"
      denominatorValue={indicator.workers}
      denominatorDetail={indicator.workerSourceLabel}
      resultLabel="Índice de frecuencia"
      result={indicator.frequency}
      goal={5}
      sourceNote={
        <>
          Datos tomados de las investigaciones AT/EL de{' '}
          <Link to="/app/sst/cumplimiento/estandares/3.2.1?tab=registro">
            3.2.1
          </Link>{' '}
          y de la{' '}
          <Link to="/app/sst/cumplimiento/autoevaluacion">autoevaluación</Link>.
          El cuadro de turnos se usa como respaldo del número de trabajadores.
        </>
      }
      warnings={
        <>
          {!indicator.isLoading && indicator.workers <= 0 && (
            <Alert tone="warning">
              No hay número de trabajadores registrado. Completa la
              autoevaluación o carga el cuadro de turnos para calcular el
              índice.
            </Alert>
          )}
          {indicator.isError && (
            <Alert tone="error">
              No se pudieron cargar los datos de AT/EL o de trabajadores.
            </Alert>
          )}
          {!indicator.isLoading && indicator.atEvents.length === 0 && (
            <Alert tone="info">
              No hay accidentes de trabajo reportados en {workspace.year}. El
              índice es 0,00 % hasta que se registre un AT en 3.2.1.
            </Alert>
          )}
        </>
      }
      breakdown={indicator.workers > 0 ? breakdown : undefined}
    >
      <IndicatorEventTable
        events={indicator.atEvents}
        title="Accidentes de trabajo del periodo"
        emptyMessage={`No hay AT reportados en ${workspace.year}.`}
        showLostDays
      />
    </IndicatorMeasurementPanel>
  );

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
            min={`${workspace.year}-01`}
            max={`${workspace.year}-12`}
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
                disabled={!indicator.yearHours?.length}
                onClick={loadYearRows}
              >
                Cargar meses del año
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={indicator.workers <= 0}
                onClick={loadAnnualResult}
              >
                Cargar resultado anual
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

        {annualPanel}
        {shiftPanel}

        <StandardExampleManager
          options={exampleOptions}
          rows={rows}
          canEdit={canEdit}
          onChange={(nextRows, message) => {
            setRows(nextRows);
            setDirty(true);
            setNotice(message);
          }}
        />

        <div className="standard-matrix-toolbar">
          <div className="row-actions">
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
