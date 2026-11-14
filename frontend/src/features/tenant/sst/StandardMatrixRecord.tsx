import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from '../../../components/Alert';
import type {
  SstMatrixColumn,
  SstMatrixRow,
} from '../../api/tenantApi';
import { FlexibleMatrixGrid } from './matrices/FlexibleMatrixGrid';
import { MatrixColumnDialog } from './matrices/MatrixColumnDialog';
import { downloadMatrixCsv } from './matrices/matrixUtils';
import type { StandardComponentProps } from './standardComponentTypes';
import type { StandardMatrixTemplate } from './standardMatrixTemplates';
import { buildStandardExampleOptions } from './standardExampleCatalog';
import { templateRows } from './standardMatrixTemplates';
import { StandardExampleManager } from './StandardExampleManager';
import { StandardSupportPanels } from './StandardSupportPanels';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';
import { useStandardRecordForm } from './useStandardRecordForm';

interface StandardMatrixHeaderState {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
}

export interface StandardMatrixExtraContext {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
  canEdit: boolean;
  form: ReturnType<typeof useStandardRecordForm>;
  saveMatrix: (
    complete: boolean,
    extraPayload?: Record<string, unknown>,
    successMessage?: string | null,
  ) => Promise<boolean>;
}

interface StandardMatrixRecordProps extends StandardComponentProps {
  template: StandardMatrixTemplate;
  headerContent?:
    | ReactNode
    | ((state: StandardMatrixHeaderState) => ReactNode);
  footerContent?: ReactNode;
  renderExtraContent?: (context: StandardMatrixExtraContext) => ReactNode;
  renderRowActions?: (row: SstMatrixRow, rowIndex: number) => ReactNode;
  seedRows?: SstMatrixRow[];
  seedLabel?: string;
  syncRows?: SstMatrixRow[];
  syncLabel?: string;
}

function matrixFromPayload(
  payload: Record<string, unknown>,
  template: StandardMatrixTemplate,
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

export function StandardMatrixRecord({
  workspace,
  canManage,
  onChanged,
  template,
  headerContent,
  footerContent,
  renderExtraContent,
  renderRowActions,
  seedRows,
  seedLabel,
  syncRows,
  syncLabel,
}: StandardMatrixRecordProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { uploadPdf } = useStandardEvidenceUpload();
  const [columns, setColumns] = useState<SstMatrixColumn[]>(
    () => matrixFromPayload(form.payload, template).columns,
  );
  const [rows, setRows] = useState<SstMatrixRow[]>(
    () => matrixFromPayload(form.payload, template).rows,
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<SstMatrixColumn | null>(
    null,
  );
  const lastLoaded = useRef<string | null>(null);
  const seeded = useRef(false);
  const previousSyncRefs = useRef<Set<string>>(new Set());
  const dismissedSyncRefs = useRef<Set<string>>(new Set());
  const canEdit = canManage && workspace.can_edit;
  const seedSourceLabel = seedLabel ?? 'la información existente';
  const exampleOptions = useMemo(
    () =>
      buildStandardExampleOptions(
        template.code,
        templateRows(template),
        template.columns,
      ),
    [template],
  );

  useEffect(() => {
    const key = workspace.record?.updated_at ?? 'new';
    if (lastLoaded.current === key) return;
    lastLoaded.current = key;
    const loaded = matrixFromPayload(
      workspace.record?.payload ?? {},
      template,
    );
    setColumns(loaded.columns);
    setRows(loaded.rows);
    setDirty(false);
  }, [template, workspace.record?.payload, workspace.record?.updated_at]);

  useEffect(() => {
    if (seeded.current || !canEdit || !seedRows?.length) return;
    seeded.current = true;
    if (rows.length > 0) return;
    setRows(seedRows);
    setDirty(true);
    setNotice(
      `Se cargaron automáticamente ${seedRows.length} fila(s) desde ${seedSourceLabel}. Revisa y guarda el avance.`,
    );
  }, [canEdit, rows.length, seedRows, seedSourceLabel]);

  useEffect(() => {
    const currentRefs = new Set(
      rows
        .map((row) => row.source_ref)
        .filter((value): value is string => Boolean(value)),
    );
    for (const ref of previousSyncRefs.current) {
      if (!currentRefs.has(ref)) dismissedSyncRefs.current.add(ref);
    }
    previousSyncRefs.current = currentRefs;

    if (!canEdit || !syncRows?.length) return;
    const missing = syncRows.filter((row) => {
      if (!row.source_ref) return false;
      return (
        !currentRefs.has(row.source_ref) &&
        !dismissedSyncRefs.current.has(row.source_ref)
      );
    });
    if (missing.length === 0) return;
    setRows((current) => [...current, ...missing]);
    setDirty(true);
    setNotice(
      `Se agregaron ${missing.length} registro(s) nuevo(s) desde ${syncLabel ?? 'las inspecciones'}. Revisa y guarda el avance.`,
    );
  }, [canEdit, rows, syncLabel, syncRows]);

  function loadSeedRows() {
    if (!seedRows?.length) return;
    setRows(seedRows);
    setDirty(true);
    setNotice(
      `Se cargaron ${seedRows.length} fila(s) desde ${seedSourceLabel}. Revisa y guarda el avance.`,
    );
  }

  const handleGridChange = useCallback(
    (nextColumns: SstMatrixColumn[], nextRows: SstMatrixRow[]) => {
      setColumns(nextColumns);
      setRows(nextRows);
      setDirty(true);
      setNotice(null);
    },
    [],
  );

  function applyExampleRows(nextRows: SstMatrixRow[], message: string) {
    setRows(nextRows);
    setDirty(true);
    setNotice(message);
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

  async function saveMatrix(
    complete: boolean,
    extraPayload: Record<string, unknown> = {},
    successMessage?: string | null,
  ): Promise<boolean> {
    setError(null);
    setNotice(null);
    const rowsWithData = rows.filter((row) =>
      Object.values(row.cells).some(
        (value) => value !== null && value !== undefined && value !== '',
      ),
    );
    if (complete && rowsWithData.length === 0) {
      setError('Agrega al menos una fila con datos antes de marcar completo.');
      return false;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          ...extraPayload,
          matrix_columns: columns,
          matrix_rows: rows,
          matrix_summary: `${rowsWithData.length} fila(s) en la matriz de ${template.title}.`,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setDirty(false);
      if (successMessage !== null) {
        setNotice(
          successMessage ??
            (complete
              ? 'Matriz guardada como completa.'
              : 'Avance de la matriz guardado.'),
        );
      }
      return true;
    } catch {
      // El hook conserva el mensaje del API.
      return false;
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-matrix-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-matrix-title">{template.title}</h3>
          <p>{template.description}</p>
        </div>

        {typeof headerContent === 'function'
          ? headerContent({ columns, rows })
          : headerContent}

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
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada: la matriz quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para editar la matriz.'}
          </Alert>
        )}

        <StandardExampleManager
          options={exampleOptions}
          rows={rows}
          canEdit={canEdit}
          onChange={applyExampleRows}
        />

        <div className="standard-matrix-toolbar">
          <div className="row-actions">
            {canEdit && seedRows && seedRows.length > 0 && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={loadSeedRows}
              >
                Cargar desde {seedSourceLabel}
              </button>
            )}
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                downloadMatrixCsv(template.title, columns, rows)
              }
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
                  onClick={() => void saveMatrix(false)}
                >
                  Guardar avance
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving}
                  onClick={() => void saveMatrix(true)}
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
          renderRowActions={renderRowActions}
          onUploadAttachment={canEdit ? uploadAttachment : undefined}
        />

        {renderExtraContent?.({
          columns,
          rows,
          canEdit,
          form,
          saveMatrix,
        })}

        {footerContent}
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
