import { confirmAction } from '../../lib/confirm';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import {
  useDeleteSstMatrixMutation,
  useGetSstMatrixQuery,
  useUpdateSstMatrixMutation,
  type SstMatrixColumn,
  type SstMatrixRow,
} from '../api/tenantApi';
import { FlexibleMatrixGrid } from './sst/matrices/FlexibleMatrixGrid';
import { MatrixColumnDialog } from './sst/matrices/MatrixColumnDialog';
import { downloadMatrixCsv } from './sst/matrices/matrixUtils';
import { useStandardEvidenceUpload } from './sst/useStandardEvidenceUpload';

export function TenantSstMatrixEditorPage({
  matrixId,
}: {
  matrixId?: string;
} = {}) {
  const { id: routeId } = useParams<{ id: string }>();
  const id = matrixId ?? routeId;
  const navigate = useNavigate();
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;

  const { data, isLoading, isError } = useGetSstMatrixQuery(id ?? '', {
    skip: !id,
  });
  const [updateMatrix, updateState] = useUpdateSstMatrixMutation();
  const [deleteMatrix, deleteState] = useDeleteSstMatrixMutation();
  const { uploadPdf } = useStandardEvidenceUpload();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [columns, setColumns] = useState<SstMatrixColumn[]>([]);
  const [rows, setRows] = useState<SstMatrixRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<SstMatrixColumn | null>(
    null,
  );
  const lastLoaded = useRef<string | null>(null);

  useEffect(() => {
    if (!data) return;
    if (lastLoaded.current === data.updated_at) return;
    lastLoaded.current = data.updated_at;
    setName(data.name);
    setDescription(data.description ?? '');
    setColumns(data.columns);
    setRows(data.rows);
    setDirty(false);
  }, [data]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  function markChanged() {
    setDirty(true);
    setNotice(null);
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

  function openAddColumn() {
    setEditingColumn(null);
    setColumnDialogOpen(true);
  }

  function openEditColumn(column: SstMatrixColumn) {
    setEditingColumn(column);
    setColumnDialogOpen(true);
  }

  function saveColumn(column: SstMatrixColumn) {
    if (editingColumn) {
      setColumns((current) =>
        current.map((item) => (item.key === editingColumn.key ? column : item)),
      );
    } else {
      setColumns((current) => [...current, column]);
      setRows((current) =>
        current.map((row) => ({
          ...row,
          cells: {
            ...row.cells,
            [column.key]: column.type === 'checkbox' ? false : null,
          },
        })),
      );
    }
    setColumnDialogOpen(false);
    setEditingColumn(null);
    markChanged();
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

  async function save() {
    if (!id) return;    setError(null);
    setNotice(null);
    if (name.trim().length < 3) {
      setError('El nombre de la matriz debe tener al menos 3 caracteres.');
      return;
    }
    try {
      await updateMatrix({
        id,
        body: {
          name: name.trim(),
          description: description.trim() || null,
          columns,
          rows,
        },
      }).unwrap();
      setDirty(false);
      setNotice('Matriz guardada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la matriz.'));
    }
  }

  async function remove() {
    if (!id || !data) return;
    if (
      !await confirmAction(
        `¿Eliminar la matriz "${data.name}"? No se podrá recuperar desde la aplicación.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteMatrix(id).unwrap();
      navigate('/app/sst/riesgos?seccion=matrices');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar la matriz.'));
    }
  }

  if (!id || isError) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se encontró la matriz solicitada. Vuelve a la lista de matrices.
          </Alert>
          <Link
            to="/app/sst/riesgos?seccion=matrices"
            className="button button--ghost"
          >
            Volver a matrices
          </Link>
        </div>
      </section>
    );
  }

  if (isLoading && !data) {
    return (
      <section className="panel panel--module">
        <p className="table-secondary" style={{ padding: 16 }}>
          Cargando matriz…
        </p>
      </section>
    );
  }

  const readOnly = !canManage;

  return (
    <section className="panel panel--module matrix-editor">
      <div className="panel-header matrix-editor__header">
        <div className="matrix-editor__identity">
          <Link
            to="/app/sst/riesgos?seccion=matrices"
            className="matrix-editor__back"
          >
            ← Matrices flexibles
          </Link>
          <span className="module-chip">SST · Matriz flexible</span>
          <input
            className="matrix-editor__name"
            value={name}
            disabled={readOnly}
            maxLength={160}
            aria-label="Nombre de la matriz"
            onChange={(event) => {
              setName(event.target.value);
              markChanged();
            }}
          />
          <textarea
            className="matrix-editor__description"
            value={description}
            disabled={readOnly}
            rows={2}
            maxLength={4000}
            aria-label="Descripción de la matriz"
            placeholder="Describe para qué sirve esta matriz."
            onChange={(event) => {
              setDescription(event.target.value);
              markChanged();
            }}
          />
          <div className="matrix-editor__meta">
            {data?.source_label && (
              <span className="badge">{data.source_label}</span>
            )}
            <span>
              {rows.length} filas · {columns.length} columnas
            </span>
            {dirty && <span className="matrix-editor__dirty">Sin guardar</span>}
          </div>
        </div>
        <div className="matrix-editor__actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => downloadMatrixCsv(name, columns, rows)}
          >
            Exportar CSV
          </button>
          {canManage && (
            <>
              <button
                type="button"
                className="button button--primary button--small"
                disabled={updateState.isLoading || !dirty}
                onClick={() => void save()}
              >
                {updateState.isLoading ? 'Guardando…' : 'Guardar cambios'}
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={deleteState.isLoading}
                onClick={() => void remove()}
              >
                Eliminar
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {readOnly && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Tienes acceso de solo lectura. Necesitas el permiso sst.manage para
            editar esta matriz.
          </Alert>
        </div>
      )}

      <div className="matrix-editor__grid">
        <FlexibleMatrixGrid
          columns={columns}
          rows={rows}
          onChange={handleGridChange}
          onAddColumn={openAddColumn}
          onEditColumn={openEditColumn}
          readOnly={readOnly}
          onUploadAttachment={readOnly ? undefined : uploadAttachment}
        />
      </div>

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
    </section>
  );
}
