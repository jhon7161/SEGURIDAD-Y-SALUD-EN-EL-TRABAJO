import { useCallback, useEffect, useRef, useState } from 'react';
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
    if (!monthlyHours) return;
    const label = monthLabel(month);
    const newRow: SstMatrixRow = {
      id: newMatrixRowId(),
      cells: {
        period: label,
        work_hours: monthlyHours.total_hours,
        accidents: 0,
        goal: 2,
        analysis: `Horas tomadas del cuadro de turnos: ${monthlyHours.total_hours} h en ${monthlyHours.workers} trabajador(es).`,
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
                    work_hours: monthlyHours.total_hours,
                  },
                }
              : row,
          )
        : [...current, newRow],
    );
    setDirty(true);
    setNotice(
      existing >= 0
        ? 'Horas del mes actualizadas en la fila existente.'
        : 'Fila agregada con las horas del cuadro de turnos.',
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

  const shiftPanel = (
    <div className="indicator-source-panel">
      <div className="form-section-heading">
        <h4>Horas hombre desde el cuadro de turnos</h4>
        <p>
          Toma las horas programadas del mes en el cuadro de turnos y úsalas en
          la fila del indicador. El número de accidentes se ajusta manualmente.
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
            <span className="stat-label">Horas programadas</span>
            <strong>
              {loadingHours
                ? '…'
                : (monthlyHours?.total_hours ?? 0).toLocaleString('es-CO')}
            </strong>
          </div>
          <div>
            <span className="stat-label">Trabajadores</span>
            <strong>{monthlyHours?.workers ?? 0}</strong>
          </div>
          <div>
            <span className="stat-label">Turnos</span>
            <strong>{monthlyHours?.shifts ?? 0}</strong>
          </div>
        </div>
        <div className="row-actions" style={{ alignItems: 'end' }}>
          {canEdit && (
            <button
              type="button"
              className="button button--primary button--small"
              disabled={loadingHours || !monthlyHours}
              onClick={addMonthRow}
            >
              Usar horas del mes en la matriz
            </button>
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
