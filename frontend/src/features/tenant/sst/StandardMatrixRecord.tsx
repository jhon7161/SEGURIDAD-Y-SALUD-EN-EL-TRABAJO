import { Link } from 'react-router-dom';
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
import { StandardRecordMeta } from './StandardRecordMeta';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';
import { useStandardRecordForm } from './useStandardRecordForm';
import { useReportStandardDirty } from './StandardDirtyContext';

interface StandardMatrixHeaderState {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
  canEdit: boolean;
  appendRows: (rows: SstMatrixRow[]) => void;
}

export interface StandardMatrixExtraContext {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
  canEdit: boolean;
  form: ReturnType<typeof useStandardRecordForm>;
  appendRows: (rows: SstMatrixRow[]) => void;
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
  showExamples?: boolean;
  renderTopContent?: (context: StandardMatrixExtraContext) => ReactNode;
  renderExtraContent?: (context: StandardMatrixExtraContext) => ReactNode;
  renderRowActions?: (row: SstMatrixRow, rowIndex: number) => ReactNode;
  /** Permite completar el estándar cuando el panel superior ya aporta los datos. */
  allowCompleteWithoutRows?: boolean;
  /** Valida el payload antes de guardar como completo. */
  validateComplete?: (payload: Record<string, unknown>) => string | null;
  /** Aporta valores por defecto o resumen calculado al payload guardado. */
  getSaveExtraPayload?: (
    payload: Record<string, unknown>,
  ) => Record<string, unknown>;
  /** Mensajes de éxito propios cuando el componente no es solo una matriz. */
  saveSuccessMessages?: {
    complete: string;
    inProgress: string;
  };
  /** Filas calculadas en vivo desde una fuente sincronizada (sin precarga manual). */
  liveRows?: SstMatrixRow[];
  seedRows?: SstMatrixRow[];
  seedLabel?: string;
  seedMatch?: (row: SstMatrixRow) => string;
  syncRows?: SstMatrixRow[];
  syncLabel?: string;
  /** Columnas de las filas automáticas que se refrescan cuando cambia la fuente. */
  syncUpdateKeys?: string[];
  /** Refresca también el PDF adjunto de las filas automáticas. */
  syncUpdateAttachment?: boolean;
  /** Texto de la columna de PDF; por defecto “PDF actividad”. */
  attachmentLabel?: string;
  /** Solo permite abrir el PDF automático, sin subir ni quitar. */
  attachmentReadOnly?: boolean;
  getColumnOptions?: (column: SstMatrixColumn) => string[] | undefined;
  /** Coloca headerContent en una columna lateral junto a la matriz. */
  splitHeader?: boolean;
}

function matrixFromPayload(
  payload: Record<string, unknown>,
  template: StandardMatrixTemplate,
): { columns: SstMatrixColumn[]; rows: SstMatrixRow[] } {
  const storedColumns = payload.matrix_columns;
  const storedRows = payload.matrix_rows;
  if (!Array.isArray(storedColumns) || storedColumns.length === 0) {
    return {
      columns: template.columns,
      rows: Array.isArray(storedRows) ? (storedRows as SstMatrixRow[]) : [],
    };
  }

  const templateByKey = new Map(
    template.columns.map((column) => [column.key, column]),
  );
  const merged = (storedColumns as SstMatrixColumn[]).map((column) => {
    const current = templateByKey.get(column.key);
    if (!current) return column;
    if (current.type === 'select' || current.type === 'formula') {
      return {
        ...column,
        type: current.type,
        options: current.options ?? column.options,
        formula: current.formula ?? column.formula,
      };
    }
    return column;
  });
  for (const column of template.columns) {
    if (!merged.some((item) => item.key === column.key)) {
      merged.push(column);
    }
  }

  return {
    columns: merged,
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
  showExamples = true,
  renderTopContent,
  renderExtraContent,
  renderRowActions,
  allowCompleteWithoutRows = false,
  validateComplete,
  getSaveExtraPayload,
  saveSuccessMessages,
  liveRows,
  seedRows,
  seedLabel,
  seedMatch,
  syncRows,
  syncLabel,
  syncUpdateKeys,
  syncUpdateAttachment = false,
  attachmentLabel,
  attachmentReadOnly = false,
  getColumnOptions,
  splitHeader = false,
}: StandardMatrixRecordProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { uploadPdf } = useStandardEvidenceUpload();
  const [columns, setColumns] = useState<SstMatrixColumn[]>(
    () => matrixFromPayload(form.payload, template).columns,
  );
  const [rows, setRows] = useState<SstMatrixRow[]>(
    () => liveRows ?? matrixFromPayload(form.payload, template).rows,
  );
  // Solo las ediciones del usuario marcan dirty: las precargas y
  // actualizaciones automáticas no deben pedir confirmación al salir.
  const [dirty, setDirty] = useState(false);
  useReportStandardDirty('matrix', dirty);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<SstMatrixColumn | null>(
    null,
  );
  const lastLoaded = useRef<string | null>(null);
  const liveSignatureRef = useRef<string | null>(null);
  const previousSyncRefs = useRef<Set<string>>(new Set());
  const dismissedSyncRefs = useRef<Set<string>>(new Set());
  const canEdit = canManage && workspace.can_edit;
  const seedSourceLabel =
    seedLabel ?? syncLabel ?? 'la información existente';
  const keyForRow = useMemo(
    () => seedMatch ?? ((row: SstMatrixRow) => row.source_ref ?? ''),
    [seedMatch],
  );
  const appendRows = useCallback(
    (nextRows: SstMatrixRow[]) => {
      const currentKeys = new Set(
        rows
          .map((row) => keyForRow(row))
          .filter((value): value is string => Boolean(value)),
      );
      const additions = nextRows.filter((row) => {
        const key = keyForRow(row);
        return Boolean(key) && !currentKeys.has(key);
      });
      if (additions.length === 0) return;
      setRows((current) => [...current, ...additions]);
      setDirty(true);
      setNotice(
        `Se agregaron ${additions.length} fila(s) desde ${seedSourceLabel}. Revisa y guarda el avance.`,
      );
    },
    [keyForRow, rows, seedSourceLabel],
  );
  const autoSeedRows = useMemo(() => {
    const unique = new Map<string, SstMatrixRow>();
    for (const row of [...(seedRows ?? []), ...(syncRows ?? [])]) {
      const key = keyForRow(row);
      if (!key || unique.has(key)) continue;
      unique.set(key, row);
    }
    return [...unique.values()];
  }, [keyForRow, seedRows, syncRows]);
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
    setRows(liveRows ?? loaded.rows);
    setDirty(false);
  }, [
    liveRows,
    template,
    workspace.record?.payload,
    workspace.record?.updated_at,
  ]);

  // Filas sincronizadas: reflejan la fuente en vivo sin marcar la matriz como
  // pendiente de guardar. Si el usuario está editando, no se pisan sus cambios.
  useEffect(() => {
    if (!liveRows || dirty) return;
    const signature = JSON.stringify(liveRows);
    if (liveSignatureRef.current === signature) return;
    liveSignatureRef.current = signature;
    setRows(liveRows);
  }, [dirty, liveRows]);

  useEffect(() => {
    if (!canEdit || liveRows) return;

    // Primera carga: si el estándar no tiene filas guardadas, siembra todas
    // las filas de la fuente. Después solo se agregan las nuevas, sin botón.
    if (
      rows.length === 0 &&
      seedRows?.length &&
      dismissedSyncRefs.current.size === 0
    ) {
      setRows(seedRows);
      setNotice(
        `Se cargaron automáticamente ${seedRows.length} fila(s) desde ${seedSourceLabel}. Revisa y guarda el avance.`,
      );
      return;
    }

    const currentKeys = new Set(
      rows
        .map((row) => keyForRow(row))
        .filter((value): value is string => Boolean(value)),
    );
    for (const ref of previousSyncRefs.current) {
      if (!currentKeys.has(ref)) dismissedSyncRefs.current.add(ref);
    }
    previousSyncRefs.current = currentKeys;

    const missing = autoSeedRows.filter((row) => {
      const key = keyForRow(row);
      return (
        Boolean(key) &&
        !currentKeys.has(key) &&
        !dismissedSyncRefs.current.has(key)
      );
    });
    if (missing.length === 0) return;
    setRows((current) => {
      // Las filas manuales se mantienen al final; las automáticas se agrupan
      // antes para no desplazar la fila que el usuario acaba de crear.
      const firstManual = current.findIndex((row) => !row.source_ref);
      if (firstManual < 0) return [...current, ...missing];
      return [
        ...current.slice(0, firstManual),
        ...missing,
        ...current.slice(firstManual),
      ];
    });
    setNotice(
      `Se agregaron ${missing.length} registro(s) nuevo(s) desde ${seedSourceLabel}. Revisa y guarda el avance.`,
    );
  }, [
    autoSeedRows,
    canEdit,
    keyForRow,
    liveRows,
    rows,
    seedRows,
    seedSourceLabel,
  ]);

  // Las filas que vienen de otra fuente (por ejemplo, certificados aprobados)
  // refrescan sus columnas administradas sin crear una copia ni exigir recarga.
  useEffect(() => {
    if (!canEdit || !syncRows?.length || !syncUpdateKeys?.length) return;
    const sourceByKey = new Map(
      syncRows.map((row) => [keyForRow(row), row]),
    );
    let changed = false;
    const nextRows = rows.map((row) => {
      if (!row.source_ref) return row;
      const source = sourceByKey.get(keyForRow(row));
      if (!source) return row;
      let rowChanged = false;
      const cells = { ...row.cells };
      for (const key of syncUpdateKeys) {
        const nextValue = source.cells[key] ?? null;
        if (cells[key] !== nextValue) {
          cells[key] = nextValue;
          rowChanged = true;
        }
      }
      let attachment = row.attachment ?? null;
      if (syncUpdateAttachment) {
        const nextAttachment = source.attachment ?? null;
        const sameAttachment =
          (attachment?.path ?? null) === (nextAttachment?.path ?? null) &&
          (attachment?.name ?? null) === (nextAttachment?.name ?? null) &&
          (attachment?.uploaded_at ?? null) ===
            (nextAttachment?.uploaded_at ?? null);
        if (!sameAttachment) {
          attachment = nextAttachment;
          rowChanged = true;
        }
      }
      if (!rowChanged) return row;
      changed = true;
      return { ...row, cells, attachment };
    });
    if (!changed) return;
    setRows(nextRows);
    setNotice(
      `Se actualizaron los datos automáticos desde ${seedSourceLabel}. Revisa y guarda el avance.`,
    );
  }, [
    canEdit,
    keyForRow,
    rows,
    seedSourceLabel,
    syncRows,
    syncUpdateAttachment,
    syncUpdateKeys,
  ]);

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
        (value) => typeof value === 'string' ? value.trim() !== '' : value != null,
      ),
    );
    if (complete && !allowCompleteWithoutRows && rowsWithData.length === 0) {
      setError('Agrega al menos una fila con datos antes de marcar completo.');
      return false;
    }
    const computedPayload = {
      ...form.payload,
      ...(getSaveExtraPayload?.(form.payload) ?? {}),
      ...extraPayload,
    };
    if (complete) {
      const validationError = validateComplete?.(computedPayload);
      if (validationError) {
        setError(validationError);
        return false;
      }
    }
    try {
      await form.saveRecord({
        payload: {
          ...computedPayload,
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
              ? (saveSuccessMessages?.complete ??
                'Matriz guardada como completa.')
              : (saveSuccessMessages?.inProgress ??
                'Avance de la matriz guardado.')),
        );
      }
      return true;
    } catch {
      // El hook conserva el mensaje del API.
      return false;
    }
  }

  const headerNode =
    typeof headerContent === 'function'
      ? headerContent({ columns, rows, canEdit, appendRows })
      : headerContent;

  const matrixToolbar = (
    <div className="standard-matrix-toolbar">
      <div className="row-actions">
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => downloadMatrixCsv(template.title, columns, rows)}
        >
          Exportar CSV
        </button>
        <span className="table-secondary standard-matrix-toolbar__meta">
          {rows.length} fila{rows.length === 1 ? '' : 's'} ·{' '}
          {columns.length} columna{columns.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="row-actions">
        {dirty && <span className="matrix-editor__dirty">Sin guardar</span>}
        {canEdit && (
          <>
            <button
              type="button"
              className="button button--ghost"
              disabled={form.saving}
              data-standard-save="primary"
              onClick={() => void saveMatrix(false)}
            >
              Guardar avance
            </button>
            <button
              type="button"
              className="button button--primary"
              disabled={form.saving}
              data-standard-save="complete"
              onClick={() => void saveMatrix(true)}
            >
              Guardar como completo
            </button>
          </>
        )}
      </div>
    </div>
  );

  const matrixContent = (
    <>
      {showExamples && !liveRows && (
        <StandardExampleManager
          options={exampleOptions}
          rows={rows}
          canEdit={canEdit}
          onChange={applyExampleRows}
        />
      )}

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
        attachmentLabel={attachmentLabel}
        attachmentReadOnly={attachmentReadOnly}
        getColumnOptions={getColumnOptions}
        compactColumns
      />

      {renderExtraContent?.({
        columns,
        rows,
        canEdit,
        form,
        appendRows,
        saveMatrix,
      })}

      {footerContent}
    </>
  );

  return (
    <>
      <section
        className="form-section standard-panel standard-matrix-panel"
        aria-labelledby="standard-matrix-title"
      >
        <div className="standard-matrix-head">
          <h3 id="standard-matrix-title">{template.title}</h3>
          <details className="standard-matrix-help">
            <summary>¿Qué pide este estándar?</summary>
            <p>{template.description}</p>
          </details>
        </div>

        {['2.8.1', '2.9.1', '2.10.1', '2.11.1'].includes(template.code) && !workspace.cycle_closed && (
          <div className="form-section">
            <strong>Verificación del último registro guardado · {workspace.year}</strong>
            <p role="status">{workspace.auto_evidence?.summary ?? 'Guarda el registro para comprobar los requisitos.'}</p>
            <div className="row-actions">
              <Link className="button button--ghost button--small"
                to={`/app/sst/riesgos?seccion=gtc45&year=${workspace.year}`}>Consultar GTC 45</Link>
              <Link className="button button--ghost button--small"
                to={`/app/sst?seccion=estandares&estandar=${template.code}&year=${workspace.year}&tab=conexiones`}>Ver acciones vinculadas</Link>
              {canEdit && (
                <Link className="button button--primary button--small"
                  to={`/app/sst/mejora?type=mejora&standard=${template.code}&year=${workspace.year}&new=1`}>Crear acción de mejora</Link>
              )}
            </div>
          </div>
        )}

        <StandardRecordMeta form={form} canEdit={canEdit} />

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

        {renderTopContent?.({
          columns,
          rows,
          canEdit,
          form,
          appendRows,
          saveMatrix,
        })}

        {splitHeader ? (
          <div className="standard-matrix-split">
            <aside
              className="standard-matrix-split__side"
              aria-label="Catálogo normativo"
            >
              {headerNode}
            </aside>
            <div className="standard-matrix-split__main">
              {matrixToolbar}
              {matrixContent}
            </div>
          </div>
        ) : (
          <>
            {headerNode}
            {matrixToolbar}
            {matrixContent}
          </>
        )}
      </section>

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
