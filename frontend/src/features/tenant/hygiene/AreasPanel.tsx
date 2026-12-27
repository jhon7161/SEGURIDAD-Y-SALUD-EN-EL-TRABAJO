import { AreaProfile } from './AreaProfile';
import type { AreaDraft } from './areaData';
import { OccupationPicker } from '../sst/OccupationPicker';
import { MasterPicker } from '../sst/MasterBoard';
import { CatalogPicker } from '../sst/PreventionCatalog';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { queryErrorMessage } from '../../../lib/api';
import { FullScreenView } from '../../../components/FullScreenView';
import { Alert } from '../../../components/Alert';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateDownloadUrlMutation,
  useCreateHygieneEvidenceMutation,
  useCreateUploadUrlMutation,
  useGetHygieneAreasQuery,
  useGetHygieneEvidenceQuery,
  useGetTenantSitesQuery,
  useUpdateHygieneCharacterizationMutation,
  type AreaEvidenceItem,
  type HygieneArea,
} from '../../api/tenantApi';
import { formatDate } from './utils';

interface AreasPanelProps {
  onRisk?: (draft: AreaDraft) => void;
  canManage: boolean;
  radiationEnabled: boolean;
}

const KIND_LABELS: Record<string, string> = {
  photo: 'Fotografía',
  inspection: 'Inspección',
  report: 'Informe',
  other: 'Otro',
};

const CHARACTERIZATION_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  characterized: 'Caracterizada',
  requires_review: 'Requiere revisión',
};

const CHARACTERIZATION_CLASSES: Record<string, string> = {
  pending: 'badge--pending',
  characterized: 'badge--active',
  requires_review: 'emo--restricciones',
};

function formatBytes(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function EvidenceCard({ item }: { item: AreaEvidenceItem }) {
  const [createDownloadUrl] = useCreateDownloadUrlMutation();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const isImage = item.mime_type.startsWith('image/');

  useEffect(() => {
    if (!isImage) return;
    let active = true;
    createDownloadUrl({
      bucket: 'employee-documents',
      path: item.file_path,
    })
      .unwrap()
      .then((result) => {
        if (active) setUrl(result.signed_url);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [createDownloadUrl, isImage, item.file_path]);

  return (
    <div className="panel" style={{ padding: 10 }}>
      <div
        style={{
          height: 120,
          borderRadius: 8,
          overflow: 'hidden',
          background: 'rgba(148, 163, 184, 0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 8,
        }}
      >
        {isImage && url ? (
          <img
            src={url}
            alt={item.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <span style={{ fontSize: 28 }}>{isImage ? '…' : 'PDF'}</span>
        )}
      </div>
      <div className="table-primary">{item.title}</div>
      <div className="table-secondary">
        {KIND_LABELS[item.kind] ?? item.kind} · {formatDate(item.captured_at)}
      </div>
      <div className="table-secondary">
        {formatBytes(item.size_bytes)} · {item.uploaded_by}
      </div>
      {error && (
        <div className="table-secondary">No se pudo generar el enlace.</div>
      )}
      <div className="row-actions" style={{ marginTop: 6 }}>
        <OpenFileButton
          bucket="employee-documents"
          path={item.file_path}
          label="Abrir"
          onError={() => setError(true)}
        />
      </div>
    </div>
  );
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);
const EMPTY_LIST: never[] = [];

export function AreasPanel({
  canManage,
  radiationEnabled,
  onRisk,
}: AreasPanelProps) {
  const [siteFilter, setSiteFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedArea, setSelectedArea] = useState<HygieneArea | null>(null);
  const [params, setParams] = useSearchParams();
  const [openedArea, setOpenedArea] = useState<HygieneArea | null>(null);
  function setDetailArea(value: HygieneArea | null) {
    setOpenedArea(value);
    if (params.has('ficha')) {
      const next = new URLSearchParams(params);
      next.delete('ficha');
      setParams(next, { replace: true });
    }
  }
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [characterizationOpen, setCharacterizationOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [evidenceForm, setEvidenceForm] = useState({
    kind: 'photo',
    title: '',
    description: '',
    captured_at: TODAY_ISO,
  });
  const [charForm, setCharForm] = useState({
    is_radiation_area: false,
    process_description: '',
    worker_count: '',
    work_schedule: '',
    hazards: '',
    last_inspection_at: '',
    status: 'pending',
  });

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSearchTerm(searchInput.trim()),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const args = useMemo(
    () => ({
      site_id: siteFilter || undefined,
      search: searchTerm || undefined,
    }),
    [siteFilter, searchTerm],
  );
  const { data: areasData, isError } = useGetHygieneAreasQuery(args);
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: evidenceData, isFetching: evidenceLoading } =
    useGetHygieneEvidenceQuery(selectedArea?.id ?? '', {
      skip: !selectedArea || !evidenceOpen,
    });
  const [updateCharacterization, { isLoading: savingCharacterization }] =
    useUpdateHygieneCharacterizationMutation();
  const [createEvidence, { isLoading: savingEvidence }] =
    useCreateHygieneEvidenceMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const areas = areasData?.items ?? EMPTY_LIST;
  const detailArea =
    openedArea ?? areas.find((row) => row.id === params.get('ficha')) ?? null;
  const sites = sitesData?.items ?? EMPTY_LIST;
  const evidence = evidenceData?.items ?? EMPTY_LIST;

  const summary = useMemo(
    () => ({
      total: areas.length,
      characterized: areas.filter(
        (area) => area.characterization_status === 'characterized',
      ).length,
      radiation: areas.filter((area) => area.is_radiation_area).length,
      alerts: areas.reduce((total, area) => total + area.open_alerts, 0),
    }),
    [areas],
  );

  function openCharacterization(area: HygieneArea) {
    setSelectedArea(area);
    setCharForm({
      is_radiation_area: area.is_radiation_area,
      process_description: area.process_description ?? '',
      worker_count: area.worker_count ? String(area.worker_count) : '',
      work_schedule: area.work_schedule ?? '',
      hazards: area.hazards ?? '',
      last_inspection_at: area.last_inspection_at ?? '',
      status: area.characterization_status,
    });
    setError(null);
    setSuccess(null);
    setCharacterizationOpen(true);
  }

  function openEvidence(area: HygieneArea) {
    setSelectedArea(area);
    setEvidenceForm({
      kind: 'photo',
      title: '',
      description: '',
      captured_at: TODAY_ISO,
    });
    setFile(null);
    setEvidenceError(null);
    setSuccess(null);
    setEvidenceOpen(true);
  }

  async function saveCharacterization(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedArea) return;
    setError(null);
    try {
      await updateCharacterization({
        areaId: selectedArea.id,
        body: {
          is_radiation_area: charForm.is_radiation_area,
          process_description: charForm.process_description || null,
          worker_count: charForm.worker_count
            ? Number(charForm.worker_count)
            : null,
          work_schedule: charForm.work_schedule || null,
          hazards: charForm.hazards || null,
          last_inspection_at: charForm.last_inspection_at || null,
          status: charForm.status,
        },
      }).unwrap();
      setCharacterizationOpen(false);
      setSuccess('Caracterización del área actualizada.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar la caracterización.'),
      );
    }
  }

  async function saveEvidence(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedArea || !file) {
      setEvidenceError('Selecciona un archivo de evidencia.');
      return;
    }
    setEvidenceError(null);
    try {
      const signed = await createUploadUrl({
        purpose: 'area_evidence',
        area_id: selectedArea.id,
        file_name: file.name,
        mime_type: file.type as
          'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp',
        size_bytes: file.size,
      }).unwrap();
      const response = await fetch(signed.signed_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      if (!response.ok) throw new Error('No se pudo subir la evidencia');
      await createEvidence({
        areaId: selectedArea.id,
        body: {
          kind: evidenceForm.kind,
          title: evidenceForm.title || file.name,
          description: evidenceForm.description || null,
          file_path: signed.path,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          captured_at: evidenceForm.captured_at || null,
        },
      }).unwrap();
      setFile(null);
      setEvidenceForm({
        kind: 'photo',
        title: '',
        description: '',
        captured_at: TODAY_ISO,
      });
      setSuccess('Evidencia cargada correctamente.');
    } catch (err) {
      setEvidenceError(
        queryErrorMessage(err, 'No se pudo guardar la evidencia.'),
      );
    }
  }

  return (
    <div>
      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar área</span>
            <input
              className="input"
              placeholder="Nombre del área"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setSearchInput('');
              setSearchTerm('');
              setSiteFilter('');
            }}
          >
            Limpiar filtros
          </button>
          <Link
            to="/app/estructura?seccion=sedes"
            className="button button--ghost button--small"
          >
            Gestionar sedes y áreas
          </Link>
          <span className="table-secondary">{areas.length} áreas</span>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: 16 }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Áreas</span>
          <strong className="stat-value">{summary.total}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Caracterizadas</span>
          <strong className="stat-value">{summary.characterized}</strong>
        </article>
        {radiationEnabled && (
          <article className="stat-card stat-card--module">
            <span className="stat-label">Áreas radiológicas</span>
            <strong className="stat-value">{summary.radiation}</strong>
          </article>
        )}
        <article className="stat-card stat-card--module">
          <span className="stat-label">Alertas abiertas</span>
          <strong className="stat-value">{summary.alerts}</strong>
        </article>
      </div>

      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar las áreas.</Alert>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Área / sede</th>
              <th>Caracterización</th>
              {radiationEnabled && <th>Radiaciones</th>}
              <th>Evidencia</th>
              <th>Última medición</th>
              <th>Alertas</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {areas.map((area) => (
              <tr key={area.id}>
                <td>
                  <div className="table-primary">{area.name}</div>
                  <div className="table-secondary">{area.site_name ?? '—'}</div>
                  <div className="table-secondary">
                    {area.process_description ?? 'Sin descripción del proceso'}
                  </div>
                  <div className="table-secondary">
                    {area.work_schedule ?? 'Sin horario'} · Factores:{' '}
                    {area.hazards ?? 'sin registrar'}
                  </div>
                </td>
                <td>
                  <span
                    className={`badge ${CHARACTERIZATION_CLASSES[area.characterization_status] ?? 'badge--inactive'}`}
                  >
                    {CHARACTERIZATION_LABELS[area.characterization_status] ??
                      area.characterization_status}
                  </span>
                  <div className="table-secondary">
                    {area.worker_count ?? 0} trabajadores
                  </div>
                  <div className="table-secondary">
                    Inspección: {formatDate(area.last_inspection_at)}
                  </div>
                </td>
                {radiationEnabled && (
                  <td>
                    {area.is_radiation_area ? (
                      <span className="badge badge--sst">Sí</span>
                    ) : (
                      <span className="table-secondary">No</span>
                    )}
                  </td>
                )}
                <td>{area.evidence_count}</td>
                <td>{formatDate(area.last_measurement_at)}</td>
                <td>
                  {area.open_alerts > 0 ? (
                    <span className="badge emo--no-apto">
                      {area.open_alerts} abierta
                      {area.open_alerts === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="table-secondary">—</span>
                  )}
                </td>
                <td className="table-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => setDetailArea(area)}
                    >
                      Ficha integral
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => openEvidence(area)}
                    >
                      Evidencia
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openCharacterization(area)}
                      >
                        Caracterizar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {areas.length === 0 && (
              <tr>
                <td colSpan={radiationEnabled ? 7 : 6} className="table-empty">
                  No hay áreas registradas en la empresa.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={Boolean(detailArea)}
        title={detailArea?.name ?? 'Ficha del área'}
        eyebrow={detailArea?.site_name ?? 'Caracterización del área'}
        wide
        onClose={() => setDetailArea(null)}
      >
        {detailArea && (
          <AreaProfile area={detailArea} manage={canManage} onRisk={onRisk}>
            <div className="form-section">
              <div className="detail-grid">
                <div>
                  <dt>Estado</dt>
                  <dd>
                    {CHARACTERIZATION_LABELS[
                      detailArea.characterization_status
                    ] ?? detailArea.characterization_status}
                  </dd>
                </div>
                <div>
                  <dt>Trabajadores expuestos</dt>
                  <dd>{detailArea.worker_count ?? 0}</dd>
                </div>
                <div>
                  <dt>Última inspección</dt>
                  <dd>{formatDate(detailArea.last_inspection_at)}</dd>
                </div>
                <div>
                  <dt>Última medición</dt>
                  <dd>{formatDate(detailArea.last_measurement_at)}</dd>
                </div>
                <div>
                  <dt>Mediciones registradas</dt>
                  <dd>{detailArea.measurement_count}</dd>
                </div>
                <div>
                  <dt>Evidencias</dt>
                  <dd>{detailArea.evidence_count}</dd>
                </div>
                <div>
                  <dt>Alertas abiertas</dt>
                  <dd>{detailArea.open_alerts}</dd>
                </div>
                {radiationEnabled && (
                  <div>
                    <dt>Área radiológica</dt>
                    <dd>{detailArea.is_radiation_area ? 'Sí' : 'No'}</dd>
                  </div>
                )}
                <div>
                  <dt>Descripción del proceso</dt>
                  <dd>
                    {detailArea.process_description ??
                      'Sin descripción registrada.'}
                  </dd>
                </div>
                <div>
                  <dt>Horario / turnos</dt>
                  <dd>
                    {detailArea.work_schedule ?? 'Sin horario registrado.'}
                  </dd>
                </div>
                <div>
                  <dt>Factores de riesgo identificados</dt>
                  <dd>{detailArea.hazards ?? 'Sin factores registrados.'}</dd>
                </div>
              </div>
              <div className="row-actions" style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => {
                    const area = detailArea;
                    setDetailArea(null);
                    openEvidence(area);
                  }}
                >
                  Ver evidencias ({detailArea.evidence_count})
                </button>
                {canManage && (
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => {
                      const area = detailArea;
                      setDetailArea(null);
                      openCharacterization(area);
                    }}
                  >
                    Caracterizar área
                  </button>
                )}
              </div>
            </div>
          </AreaProfile>
        )}
      </FullScreenView>

      <FullScreenView
        open={characterizationOpen}
        title="Caracterización del área"
        eyebrow={selectedArea?.name}
        wide
        onClose={() => setCharacterizationOpen(false)}
      >
        <form className="form-section" onSubmit={saveCharacterization}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="detail-list">
            <div>
              <dt>Área</dt>
              <dd>{selectedArea?.name}</dd>
            </div>
            <div>
              <dt>Sede</dt>
              <dd>{selectedArea?.site_name ?? '—'}</dd>
            </div>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={charForm.status}
                onChange={(event) =>
                  setCharForm({ ...charForm, status: event.target.value })
                }
              >
                <option value="pending">Pendiente</option>
                <option value="characterized">Caracterizada</option>
                <option value="requires_review">Requiere revisión</option>
              </select>
            </label>
            {radiationEnabled && (
              <label className="field checkbox-field checkbox-field--inline">
                <input
                  type="checkbox"
                  checked={charForm.is_radiation_area}
                  onChange={(event) =>
                    setCharForm({
                      ...charForm,
                      is_radiation_area: event.target.checked,
                    })
                  }
                />
                <span>Área de radiaciones ionizantes</span>
              </label>
            )}
            <label className="field">
              <span>Trabajadores expuestos</span>
              <input
                className="input"
                type="number"
                min={0}
                value={charForm.worker_count}
                onChange={(event) =>
                  setCharForm({ ...charForm, worker_count: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Última inspección</span>
              <input
                className="input"
                type="date"
                value={charForm.last_inspection_at}
                onChange={(event) =>
                  setCharForm({
                    ...charForm,
                    last_inspection_at: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Descripción del proceso</span>
              <textarea
                className="input textarea"
                rows={2}
                value={charForm.process_description}
                onChange={(event) =>
                  setCharForm({
                    ...charForm,
                    process_description: event.target.value,
                  })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Horario / turnos</span>
              <input
                className="input"
                value={charForm.work_schedule}
                onChange={(event) =>
                  setCharForm({
                    ...charForm,
                    work_schedule: event.target.value,
                  })
                }
              />
            </label>
            {characterizationOpen && (
              <details style={{ gridColumn: '1 / -1', minWidth: 0 }}>
                <summary style={{ cursor: 'pointer' }}>
                  Añadir factores por ocupación · CUOC
                </summary>
                <OccupationPicker
                  embedded
                  onPick={(item) => {
                    const tag = item.notes?.split(']')[0];
                    if (!tag || charForm.hazards.includes(tag + ']')) {
                      setError('Esta ficha ya está asociada al área.');
                      return;
                    }
                    const hazards = [charForm.hazards, item.task, item.notes]
                      .filter(Boolean)
                      .join('\n');
                    if (hazards.length > 3000) {
                      setError(
                        'Resume los factores del área antes de agregar esta ficha. El límite es 3000 caracteres.',
                      );
                      return;
                    }
                    setError(null);
                    setCharForm((f) => ({ ...f, hazards }));
                  }}
                />
              </details>
            )}
            {characterizationOpen && (
              <MasterPicker
                mode="area"
                apply={(item) => {
                  const marker = '[' + item.code + ']';
                  if (charForm.hazards.includes(marker))
                    return 'La ficha ya está en el área.';
                  const hazards = [
                    charForm.hazards,
                    marker +
                      ' ' +
                      item.title +
                      (item.risk ? ' · ' + item.risk : ''),
                    item.steps,
                  ]
                    .filter(Boolean)
                    .join('\n');
                  if (hazards.length > 3000)
                    return 'Se superan los 3000 caracteres. Resume los factores y vuelve a intentar.';
                  setCharForm((f) => ({ ...f, hazards }));
                  return 'Propuesta añadida a Factores de riesgo. Puedes editarla antes de guardar.';
                }}
              />
            )}
            {characterizationOpen && (
              <CatalogPicker
                site={selectedArea?.site_id}
                area={selectedArea?.id}
                onUse={(text) =>
                  setCharForm((f) => ({
                    ...f,
                    hazards: [...new Set([...f.hazards.split('\n'), text])]
                      .filter(Boolean)
                      .join('\n'),
                  }))
                }
              />
            )}
            <label className="field field--span-2">
              <span>Factores de riesgo identificados</span>
              <textarea
                className="input textarea"
                rows={2}
                value={charForm.hazards}
                onChange={(event) =>
                  setCharForm({ ...charForm, hazards: event.target.value })
                }
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setCharacterizationOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingCharacterization}
            >
              {savingCharacterization
                ? 'Guardando…'
                : 'Guardar caracterización'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView
        open={evidenceOpen}
        title="Evidencia del área"
        eyebrow={selectedArea?.name}
        wide
        onClose={() => setEvidenceOpen(false)}
      >
        <div className="form-section">
          {success && (
            <Alert tone="success" onClose={() => setSuccess(null)}>
              {success}
            </Alert>
          )}
          {evidenceError && (
            <Alert tone="error" onClose={() => setEvidenceError(null)}>
              {evidenceError}
            </Alert>
          )}
          <div className="detail-list">
            <div>
              <dt>Sede</dt>
              <dd>{selectedArea?.site_name ?? '—'}</dd>
            </div>
            {radiationEnabled && (
              <div>
                <dt>Radiaciones</dt>
                <dd>{selectedArea?.is_radiation_area ? 'Sí' : 'No'}</dd>
              </div>
            )}
            <div>
              <dt>Última inspección</dt>
              <dd>{formatDate(selectedArea?.last_inspection_at)}</dd>
            </div>
            <div>
              <dt>Evidencias</dt>
              <dd>{selectedArea?.evidence_count ?? evidence.length}</dd>
            </div>
          </div>

          {canManage && (
            <form className="form-section" onSubmit={saveEvidence}>
              <div className="form-section-heading">
                <h3>Adjuntar evidencia</h3>
                <p>
                  Fotografías del estado del área, actas o informes de
                  inspección.
                </p>
              </div>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Tipo</span>
                  <select
                    className="input"
                    value={evidenceForm.kind}
                    onChange={(event) =>
                      setEvidenceForm({
                        ...evidenceForm,
                        kind: event.target.value,
                      })
                    }
                  >
                    <option value="photo">Fotografía</option>
                    <option value="inspection">Inspección</option>
                    <option value="report">Informe</option>
                    <option value="other">Otro</option>
                  </select>
                </label>
                <label className="field">
                  <span>Fecha de captura</span>
                  <input
                    className="input"
                    type="date"
                    value={evidenceForm.captured_at}
                    onChange={(event) =>
                      setEvidenceForm({
                        ...evidenceForm,
                        captured_at: event.target.value,
                      })
                    }
                  />
                </label>
                <label className="field field--span-2">
                  <span>Título *</span>
                  <input
                    className="input"
                    value={evidenceForm.title}
                    onChange={(event) =>
                      setEvidenceForm({
                        ...evidenceForm,
                        title: event.target.value,
                      })
                    }
                    placeholder="Ej: Inspección de iluminación octubre"
                    required
                  />
                </label>
                <label className="field field--span-2">
                  <span>Descripción</span>
                  <textarea
                    className="input textarea"
                    rows={2}
                    value={evidenceForm.description}
                    onChange={(event) =>
                      setEvidenceForm({
                        ...evidenceForm,
                        description: event.target.value,
                      })
                    }
                  />
                </label>
                <label className="field field--span-2">
                  <span>Archivo (foto o PDF) *</span>
                  <input
                    className="input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={(event) =>
                      setFile(event.target.files?.[0] ?? null)
                    }
                    required
                  />
                </label>
              </div>
              <div className="form-actions">
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={savingEvidence}
                >
                  {savingEvidence ? 'Cargando…' : 'Subir evidencia'}
                </button>
              </div>
            </form>
          )}

          <div className="form-section-heading">
            <h3>Repositorio</h3>
            <p>
              {evidenceLoading
                ? 'Cargando evidencias…'
                : `${evidence.length} archivos`}
            </p>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            {evidence.map((item) => (
              <EvidenceCard key={item.id} item={item} />
            ))}
          </div>
          {!evidenceLoading && evidence.length === 0 && (
            <p className="table-secondary">
              Aún no hay evidencia para esta área.
            </p>
          )}
        </div>
      </FullScreenView>
    </div>
  );
}
