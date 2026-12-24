import { useEffect, useMemo, useState } from 'react';
import { FullScreenView } from '../../../../components/FullScreenView';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstMatrixMutation,
  useGetSstMatrixSourcesQuery,
  usePreviewSstMatrixMutation,
  type SstMatrixColumn,
  type SstMatrixPreviewResponse,
  type SstMatrixRow,
  type SstMatrixSource,
} from '../../../api/tenantApi';
import {
  downloadMatrixCsv,
  emptyRow,
  formatCell,
  resolveCellValue,
} from './matrixUtils';

interface NewMatrixDialogProps {
  open: boolean;
  initialSource?: SstMatrixSource['key'] | null;
  onClose: () => void;
  onCreated: (matrixId: string) => void;
}

type Step = 'source' | 'fields' | 'preview';

const SOURCE_DEFAULT_NAMES: Record<SstMatrixSource['key'], string> = {
  risks: 'Matriz de riesgos',
  employees: 'Matriz de colaboradores',
  epp: 'Matriz de EPP por cargo',
  standards: 'Matriz de estándares SST',
};

function blankColumns(): SstMatrixColumn[] {
  return [
    { key: 'elemento', label: 'Elemento', type: 'text', width: 220 },
    {
      key: 'descripcion',
      label: 'Descripción',
      type: 'textarea',
      width: 300,
    },
    { key: 'responsable', label: 'Responsable', type: 'text', width: 180 },
    { key: 'fecha', label: 'Fecha', type: 'date', width: 140 },
    {
      key: 'cumple',
      label: 'Cumple',
      type: 'select',
      width: 120,
      options: ['Sí', 'No', 'Parcial', 'No aplica'],
    },
  ];
}

function blankRows(columns: SstMatrixColumn[]): SstMatrixRow[] {
  return Array.from({ length: 3 }, () => emptyRow(columns));
}

const EMPTY_LIST: never[] = [];

export function NewMatrixDialog({
  open,
  initialSource = null,
  onClose,
  onCreated,
}: NewMatrixDialogProps) {
  const { data: sourcesData, isLoading: loadingSources } =
    useGetSstMatrixSourcesQuery();
  const [previewMatrix, previewState] = usePreviewSstMatrixMutation();
  const [createMatrix, createState] = useCreateSstMatrixMutation();

  const [step, setStep] = useState<Step>('source');
  const [sourceKey, setSourceKey] = useState<SstMatrixSource['key'] | null>(
    initialSource,
  );
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [preview, setPreview] = useState<SstMatrixPreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sources = sourcesData?.sources ?? EMPTY_LIST;
  const source = useMemo(
    () => sources.find((item) => item.key === sourceKey) ?? null,
    [sources, sourceKey],
  );

  useEffect(() => {
    if (!open) return;
    setStep(initialSource ? 'fields' : 'source');
    setSourceKey(initialSource ?? null);
    setSelectedFields([]);
    setSearch('');
    setName(initialSource ? SOURCE_DEFAULT_NAMES[initialSource] : '');
    setDescription('');
    setPreview(null);
    setError(null);
  }, [open, initialSource]);

  useEffect(() => {
    if (!source) return;
    setSelectedFields(
      source.fields
        .filter((field) => field.default_selected)
        .map((field) => field.key),
    );
    setName((current) => current || SOURCE_DEFAULT_NAMES[source.key]);
  }, [source]);

  function chooseSource(next: SstMatrixSource) {
    setSourceKey(next.key);
    setPreview(null);
    setError(null);
    setStep('fields');
  }

  function toggleField(key: string) {
    setSelectedFields((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  }

  async function loadPreview() {
    if (!source) return;
    setError(null);
    if (selectedFields.length === 0) {
      setError('Selecciona al menos una columna de la fuente.');
      return;
    }
    try {
      const result = await previewMatrix({
        source_key: source.key,
        fields: selectedFields,
        search: search.trim() || undefined,
        limit: 500,
      }).unwrap();
      setPreview(result);
      setStep('preview');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo previsualizar la matriz.'));
    }
  }

  async function createBlank() {
    setError(null);
    const columns = blankColumns();
    try {
      const result = await createMatrix({
        name: name.trim() || 'Nueva matriz',
        description: description.trim() || null,
        source_key: null,
        source_label: 'Matriz vacía',
        columns,
        rows: blankRows(columns),
      }).unwrap();
      onCreated(result.id);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear la matriz.'));
    }
  }

  async function savePreview() {
    if (!preview) return;
    setError(null);
    if (name.trim().length < 3) {
      setError('Escribe un nombre de matriz de al menos 3 caracteres.');
      return;
    }
    try {
      const result = await createMatrix({
        name: name.trim(),
        description: description.trim() || null,
        source_key: preview.source_key,
        source_label: preview.source_label,
        columns: preview.columns,
        rows: preview.rows,
      }).unwrap();
      onCreated(result.id);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear la matriz.'));
    }
  }

  const busy = previewState.isLoading || createState.isLoading;

  return (
    <FullScreenView
      open={open}
      title="Nueva matriz flexible"
      eyebrow="SST · Matrices"
      wide
      onClose={onClose}
    >
      <div className="matrix-wizard">
        <div className="matrix-wizard__steps" aria-label="Pasos de creación">
          {[
            ['source', '1. Información'],
            ['fields', '2. Columnas'],
            ['preview', '3. Vista previa'],
          ].map(([id, label]) => (
            <span
              key={id}
              className={`matrix-wizard__step${
                step === id ? ' matrix-wizard__step--active' : ''
              }`}
            >
              {label}
            </span>
          ))}
        </div>

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {step === 'source' && (
          <>
            <p className="table-secondary">
              Elige de dónde saldrán las filas iniciales. Después podrás agregar
              columnas y filas propias como en una hoja de cálculo.
            </p>
            {loadingSources && (
              <p className="table-secondary">Cargando fuentes de datos…</p>
            )}
            <div className="matrix-source-grid">
              <button
                type="button"
                className="matrix-source-card matrix-source-card--blank"
                onClick={() => void createBlank()}
                disabled={busy}
              >
                <strong>Matriz vacía</strong>
                <span>
                  Empieza con columnas básicas y crea tu propia estructura.
                </span>
                <em>Sin datos iniciales</em>
              </button>
              {sources.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`matrix-source-card${
                    sourceKey === item.key ? ' matrix-source-card--active' : ''
                  }`}
                  onClick={() => chooseSource(item)}
                >
                  <strong>{item.label}</strong>
                  <span>{item.description}</span>
                  <em>
                    {item.count} {item.count === 1 ? 'registro' : 'registros'} ·{' '}
                    {item.fields.length} columnas disponibles
                  </em>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'fields' && source && (
          <>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Nombre de la matriz *</span>
                <input
                  className="input"
                  value={name}
                  maxLength={160}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={SOURCE_DEFAULT_NAMES[source.key]}
                />
              </label>
              <label className="field">
                <span>Buscar en la fuente (opcional)</span>
                <input
                  className="input"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Filtra por nombre, cédula, proceso o código"
                />
              </label>
            </div>
            <label className="field">
              <span>Descripción (opcional)</span>
              <textarea
                className="input"
                rows={2}
                value={description}
                maxLength={4000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Para qué sirve esta matriz y quién la usa."
              />
            </label>

            <div className="matrix-field-picker">
              <div className="matrix-field-picker__head">
                <strong>Columnas que quieres traer</strong>
                <span className="table-secondary">
                  {selectedFields.length} de {source.fields.length} seleccionadas
                </span>
              </div>
              <div className="matrix-field-grid">
                {source.fields.map((field) => (
                  <label key={field.key} className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={selectedFields.includes(field.key)}
                      onChange={() => toggleField(field.key)}
                    />
                    <span>
                      {field.label}
                      <em className="table-secondary"> · {field.type}</em>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="row-actions" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setStep('source');
                  setPreview(null);
                }}
              >
                Volver
              </button>
              <div className="row-actions">
                {preview && (
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => setStep('preview')}
                  >
                    Ver vista previa
                  </button>
                )}
                <button
                  type="button"
                  className="button button--primary"
                  disabled={busy || selectedFields.length === 0}
                  onClick={() => void loadPreview()}
                >
                  {previewState.isLoading
                    ? 'Consultando…'
                    : 'Generar vista previa'}
                </button>
              </div>
            </div>
          </>
        )}

        {step === 'preview' && preview && (
          <>
            <div className="matrix-preview__summary">
              <div>
                <span className="stat-label">Fuente</span>
                <strong>{preview.source_label}</strong>
              </div>
              <div>
                <span className="stat-label">Filas</span>
                <strong>{preview.total}</strong>
              </div>
              <div>
                <span className="stat-label">Columnas</span>
                <strong>{preview.columns.length}</strong>
              </div>
            </div>
            {preview.truncated && (
              <Alert tone="info">
                Se cargarán las primeras {preview.rows.length} filas de{' '}
                {preview.total}. Puedes agregar el resto manualmente o crear otra
                matriz con un filtro más específico.
              </Alert>
            )}
            <div className="table-wrap">
              <table className="data-table data-table--wide">
                <thead>
                  <tr>
                    {preview.columns.slice(0, 6).map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 5).map((row) => (
                    <tr key={row.id}>
                      {preview.columns.slice(0, 6).map((column) => (
                        <td key={column.key}>
                          {formatCell(
                            resolveCellValue(row, column, preview.columns),
                            column,
                          ) || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.rows.length > 5 && (
              <p className="table-secondary">
                Mostrando 5 de {preview.rows.length} filas importadas.
              </p>
            )}
            <label className="field">
              <span>Nombre de la matriz *</span>
              <input
                className="input"
                value={name}
                maxLength={160}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className="row-actions" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setStep('fields')}
                disabled={createState.isLoading}
              >
                Cambiar columnas
              </button>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() =>
                    downloadMatrixCsv(
                      name || 'vista-previa',
                      preview.columns,
                      preview.rows,
                    )
                  }
                >
                  Exportar vista previa
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={createState.isLoading}
                  onClick={() => void savePreview()}
                >
                  {createState.isLoading ? 'Creando…' : 'Crear matriz'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </FullScreenView>
  );
}
