import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import {
  useDeleteSstMatrixMutation,
  useGetSstMatricesQuery,
  type SstMatrixSource,
} from '../api/tenantApi';
import { NewMatrixDialog } from './sst/matrices/NewMatrixDialog';

const VALID_SOURCES: SstMatrixSource['key'][] = [
  'risks',
  'employees',
  'epp',
  'standards',
];

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function TenantSstMatricesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedSource = searchParams.get('source');
  const initialSource = VALID_SOURCES.includes(
    requestedSource as SstMatrixSource['key'],
  )
    ? (requestedSource as SstMatrixSource['key'])
    : null;

  const { data, isLoading, isError } = useGetSstMatricesQuery();
  const [deleteMatrix, deleteState] = useDeleteSstMatrixMutation();
  const [dialogOpen, setDialogOpen] = useState(Boolean(initialSource));
  const [error, setError] = useState<string | null>(null);

  const matrices = data?.items ?? [];

  async function removeMatrix(id: string, name: string) {
    if (
      !await confirmAction(
        `¿Eliminar la matriz "${name}"? Esta acción conserva la auditoría pero la matriz dejará de estar disponible.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteMatrix(id).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar la matriz.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Matrices</span>
          <h2>Matrices flexibles</h2>
          <p>
            Hojas de cálculo propias para riesgos, EPP, colaboradores o
            estándares. Importa información existente y agrega las columnas y
            filas que necesites.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => {
              if (requestedSource) setSearchParams({}, { replace: true });
              setDialogOpen(true);
            }}
          >
            Nueva matriz
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar las matrices.</Alert>
        </div>
      )}

      {isLoading && (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Cargando matrices…
        </p>
      )}

      {!isLoading && matrices.length === 0 && (
        <div className="matrix-empty">
          <h3>Aún no hay matrices flexibles</h3>
          <p>
            Crea la primera desde la Matriz GTC 45, los colaboradores, el EPP o
            los estándares SST. También puedes empezar con una hoja vacía.
          </p>
          {canManage && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setDialogOpen(true)}
            >
              Crear mi primera matriz
            </button>
          )}
        </div>
      )}

      {matrices.length > 0 && (
        <div className="matrix-list">
          {matrices.map((matrix) => (
            <article key={matrix.id} className="matrix-list__card">
              <div className="matrix-list__main">
                <div className="matrix-list__title">
                  <h3>{matrix.name}</h3>
                  {matrix.source_label && (
                    <span className="badge">{matrix.source_label}</span>
                  )}
                </div>
                <p className="table-secondary">
                  {matrix.description ?? 'Sin descripción.'}
                </p>
                <div className="matrix-list__meta">
                  <span>
                    <strong>{matrix.row_count}</strong> filas
                  </span>
                  <span>
                    <strong>{matrix.column_count}</strong> columnas
                  </span>
                  <span>Actualizada {formatDate(matrix.updated_at)}</span>
                </div>
              </div>
              <div className="matrix-list__actions">
                <Link
                  to={`/app/sst/riesgos?seccion=matrices&matriz=${matrix.id}`}
                  className="button button--primary button--small"
                >
                  Abrir
                </Link>
                {canManage && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    disabled={deleteState.isLoading}
                    onClick={() => void removeMatrix(matrix.id, matrix.name)}
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <NewMatrixDialog
        open={dialogOpen}
        initialSource={initialSource}
        onClose={() => {
          setDialogOpen(false);
          if (requestedSource) setSearchParams({}, { replace: true });
        }}
        onCreated={(matrixId) => {
          setDialogOpen(false);
          navigate(`/app/sst/riesgos?seccion=matrices&matriz=${matrixId}`);
        }}
      />
    </section>
  );
}
