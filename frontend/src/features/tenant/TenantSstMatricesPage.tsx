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

function normalizeQuery(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function TenantSstMatricesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedSource = searchParams.get('source');
  function clearRequestedSource() {
    if (!requestedSource) return;
    const next = new URLSearchParams(searchParams);
    next.delete('source');
    setSearchParams(next, { replace: true });
  }
  const initialSource = VALID_SOURCES.includes(
    requestedSource as SstMatrixSource['key'],
  )
    ? (requestedSource as SstMatrixSource['key'])
    : null;

  const { data, isLoading, isError } = useGetSstMatricesQuery();
  const [deleteMatrix, deleteState] = useDeleteSstMatrixMutation();
  const [dialogOpen, setDialogOpen] = useState(Boolean(initialSource));
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  const [cards, setCards] = useState(true);
  const matrices = data?.items ?? [];
  const needle = normalizeQuery(query.trim());
  const visible = matrices
    .filter((matrix) =>
      normalizeQuery(
        [matrix.name, matrix.source_label, matrix.description].join(' '),
      ).includes(needle),
    )
    .sort((a, b) => {
      if (sort === 'name')
        return a.name.localeCompare(b.name, 'es', { numeric: true });
      if (sort === 'rows') return Number(b.row_count) - Number(a.row_count);
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });

  async function removeMatrix(id: string, name: string) {
    if (
      !(await confirmAction(
        `¿Eliminar la matriz "${name}"? Esta acción conserva la auditoría pero la matriz dejará de estar disponible.`,
      ))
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
    <section className="panel panel--module matrix-library">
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
              clearRequestedSource();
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

      {!isLoading && !isError && matrices.length === 0 && (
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
        <>
          <div className="library-controls">
            <label className="library-search">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
              <input
                type="search"
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar matrices"
                placeholder="Nombre, origen o descripción"
              />
            </label>
            <select
              className="input"
              aria-label="Ordenar matrices"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Última actualización</option>
              <option value="name">Nombre de A a Z</option>
              <option value="rows">Más filas</option>
            </select>
            <div
              className="view-switch"
              role="group"
              aria-label="Presentación de las matrices"
            >
              <button
                type="button"
                aria-pressed={cards}
                onClick={() => setCards(true)}
              >
                Tarjetas
              </button>
              <button
                type="button"
                aria-pressed={!cards}
                onClick={() => setCards(false)}
              >
                Lista
              </button>
            </div>
            <span role="status">
              {visible.length} de {matrices.length}
            </span>
          </div>
          {!visible.length && (
            <div className="matrix-empty">
              <h3>Sin coincidencias</h3>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setQuery('')}
              >
                Limpiar búsqueda
              </button>
            </div>
          )}
          <div className="matrix-list" data-view={cards ? 'cards' : 'list'}>
            {visible.map((matrix) => (
              <article key={matrix.id} className="matrix-list__card">
                <div className="matrix-list__main">
                  <div className="matrix-list__title">
                    <span className="sheet-icon" aria-hidden="true">
                      <svg
                        width="21"
                        height="21"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        fill="none"
                      >
                        <rect x="2" y="3" width="20" height="18" rx="3" />
                        <path d="M2 9h20M2 15h20M9 9v12" />
                      </svg>
                    </span>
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
                    aria-label={`Abrir matriz ${matrix.name}`}
                    to={`/app/sst/riesgos?seccion=matrices&matriz=${matrix.id}`}
                    className="button button--primary button--small"
                  >
                    Abrir
                  </Link>
                  {canManage && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      aria-label={`Eliminar matriz ${matrix.name}`}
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
        </>
      )}

      <NewMatrixDialog
        open={dialogOpen}
        initialSource={initialSource}
        onClose={() => {
          setDialogOpen(false);
          clearRequestedSource();
        }}
        onCreated={(matrixId) => {
          setDialogOpen(false);
          navigate(`/app/sst/riesgos?seccion=matrices&matriz=${matrixId}`);
        }}
      />
    </section>
  );
}
