import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateTime } from '../../../lib/format';
import {
  useCommentSstCaseMutation,
  useGetSstCaseQuery,
  useTransferSstCaseMutation,
  useUpdateSstCaseMutation,
  type SstCaseArea,
  type SstCaseStatus,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import {
  CASE_AREA_ORDER,
  CASE_STATUS_LABELS,
  areaLabel,
  categoryLabel,
  priorityLabel,
  priorityTone,
  statusLabel,
  statusTone,
} from './sstCaseLabels';

interface CaseManagementState {
  status: SstCaseStatus;
  resolution: string;
  comment: string;
  transferArea: SstCaseArea | '';
  transferReason: string;
  transferNotes: string;
}

function requesterName(detail: {
  requester_employee_name: string | null;
  requester_name: string | null;
}): string {
  return (
    detail.requester_employee_name?.trim() ||
    detail.requester_name?.trim() ||
    'Solicitante sin nombre'
  );
}

export function TenantSstCaseDetailPage({
  caseId,
}: {
  caseId?: string;
} = {}) {
  const { id: routeId } = useParams<{ id: string }>();
  const id = caseId ?? routeId ?? '';
  const location = useLocation();
  const initialNotice =
    (location.state as { notice?: string } | null)?.notice ?? null;
  const { data: detail, isLoading, isError, isFetching, refetch } =
    useGetSstCaseQuery(id ?? '', {
      skip: !id,
      refetchOnMountOrArgChange: true,
    });
  const [updateCase, updateState] = useUpdateSstCaseMutation();
  const [transferCase, transferState] = useTransferSstCaseMutation();
  const [commentCase, commentState] = useCommentSstCaseMutation();
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [error, setError] = useState<string | null>(null);
  const [management, setManagement] = useState<CaseManagementState>({
    status: 'open',
    resolution: '',
    comment: '',
    transferArea: '',
    transferReason: '',
    transferNotes: '',
  });

  const currentCase = detail?.case;
  const canManage = detail?.permissions.can_manage ?? false;
  const canTransfer = detail?.permissions.can_transfer ?? false;
  const saving =
    updateState.isLoading ||
    transferState.isLoading ||
    commentState.isLoading;
  const targetAreas = CASE_AREA_ORDER.filter(
    (area) => area !== currentCase?.current_area,
  );

  useEffect(() => {
    if (!detail) return;
    setManagement({
      status: detail.case.status,
      resolution: detail.case.resolution ?? '',
      comment: '',
      transferArea: '',
      transferReason: '',
      transferNotes: '',
    });
  }, [detail?.case.id, detail?.case.status, detail?.case.resolution]);

  async function addComment() {
    if (!currentCase || management.comment.trim().length < 2) return;
    setError(null);
    setNotice(null);
    try {
      await commentCase({
        id: currentCase.id,
        body: { body: management.comment.trim() },
      }).unwrap();
      setManagement((current) => ({ ...current, comment: '' }));
      setNotice('Comentario agregado al historial del caso.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo agregar el comentario.'));
    }
  }

  async function saveManagement() {
    if (!currentCase) return;
    setError(null);
    setNotice(null);
    if (
      (management.status === 'resolved' || management.status === 'closed') &&
      !management.resolution.trim()
    ) {
      setError('Registra la solución antes de resolver o cerrar el caso.');
      return;
    }
    try {
      await updateCase({
        id: currentCase.id,
        body: {
          status: management.status,
          ...(management.status === 'resolved' ||
          management.status === 'closed'
            ? { resolution: management.resolution.trim() }
            : {}),
        },
      }).unwrap();
      setNotice('Gestión del caso actualizada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el caso.'));
    }
  }

  async function transferCurrentCase() {
    if (!currentCase || !management.transferArea) {
      setError('Selecciona el área de destino para remitir el caso.');
      return;
    }
    if (!management.transferReason.trim()) {
      setError('Escribe el motivo de la remisión.');
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await transferCase({
        id: currentCase.id,
        body: {
          to_area: management.transferArea,
          reason: management.transferReason.trim(),
          notes: management.transferNotes.trim() || null,
        },
      }).unwrap();
      setNotice(
        `Caso remitido a ${areaLabel(management.transferArea)}. El historial conserva el motivo.`,
      );
      setManagement((current) => ({
        ...current,
        transferArea: '',
        transferReason: '',
        transferNotes: '',
      }));
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo remitir el caso.'));
    }
  }

  if (!id) {
    return (
      <section className="panel panel--module sst-case-page">
        <Alert tone="error" title="Caso no identificado">
          La dirección no contiene un identificador de caso.
        </Alert>
        <Link to="/app/sst/comunicacion?vista=casos" className="button button--ghost">
          Volver a la bandeja
        </Link>
      </section>
    );
  }

  if (isLoading && !currentCase) {
    return (
      <section className="panel panel--module sst-case-page">
        <div className="sst-case-page__breadcrumb">
          <span>Casos por áreas</span>
          <span aria-hidden="true">/</span>
          <span>Detalle</span>
        </div>
        <div className="sst-accountability__loading">
          <strong>Cargando el caso…</strong>
          <span>Trayendo descripción, adjuntos, historial y remisiones.</span>
        </div>
      </section>
    );
  }

  if (isError || !detail || !currentCase) {
    return (
      <section className="panel panel--module sst-case-page">
        <div className="sst-case-page__breadcrumb">
          <span>Casos por áreas</span>
          <span aria-hidden="true">/</span>
          <span>Detalle</span>
        </div>
        <Alert tone="error" title="No se pudo abrir el caso">
          Revisa la conexión o vuelve a la bandeja.{' '}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void refetch()}
          >
            Reintentar
          </button>
        </Alert>
        <Link to="/app/sst/comunicacion?vista=casos" className="button button--ghost">
          Volver a la bandeja
        </Link>
      </section>
    );
  }

  return (
    <section className="panel panel--module sst-case-page">
      <nav className="sst-case-page__breadcrumb" aria-label="Ruta de navegación">
        <span>Casos por áreas</span>
        <span aria-hidden="true">/</span>
        <span>{currentCase.case_number}</span>
      </nav>

      <div className="sst-case-page__header">
        <div>
          <span className="eyebrow">GLPI · {areaLabel(currentCase.current_area)}</span>
          <h2>
            {currentCase.case_number} · {currentCase.title}
          </h2>
          <div className="sst-case-detail__badges">
            <span
              className={`sst-case-area-badge sst-case-area-badge--${currentCase.current_area}`}
            >
              {areaLabel(currentCase.current_area)}
            </span>
            <span className={`badge badge--${statusTone(currentCase.status)}`}>
              {statusLabel(currentCase.status)}
            </span>
            <span
              className={`badge badge--${priorityTone(currentCase.priority)}`}
            >
              Prioridad {priorityLabel(currentCase.priority)}
            </span>
            <span className="badge badge--none">
              {categoryLabel(currentCase.category)}
            </span>
          </div>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst/comunicacion?vista=casos"
            className="button button--ghost button--small"
          >
            Volver a la bandeja
          </Link>
          <Link
            to="/app/sst/comunicacion?caso=nuevo"
            className="button button--primary button--small"
          >
            Nuevo caso
          </Link>
        </div>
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

      <div className="sst-case-detail">
        <div className="sst-case-detail__meta">
          <div>
            <span className="stat-label">Solicitante</span>
            <strong>{requesterName(currentCase)}</strong>
          </div>
          <div>
            <span className="stat-label">Sede</span>
            <strong>{currentCase.site_name ?? 'Sin sede'}</strong>
          </div>
          <div>
            <span className="stat-label">Creado</span>
            <strong>{formatDateTime(currentCase.created_at)}</strong>
          </div>
          <div>
            <span className="stat-label">Actualizado</span>
            <strong>{formatDateTime(currentCase.updated_at)}</strong>
          </div>
          <div>
            <span className="stat-label">Activo</span>
            <strong>
              {currentCase.asset_name ?? 'No especificado'}
              {currentCase.asset_tag ? ` · ${currentCase.asset_tag}` : ''}
            </strong>
          </div>
          <div>
            <span className="stat-label">Área de origen</span>
            <strong>{areaLabel(currentCase.origin_area)}</strong>
          </div>
        </div>

        <div className="sst-case-detail__description">
          <span className="stat-label">Descripción</span>
          <p>{currentCase.description}</p>
          {currentCase.photo_path && (
            <OpenFileButton
              bucket="sst-evidence"
              path={currentCase.photo_path}
              label={`Ver adjunto${
                currentCase.photo_name ? `: ${currentCase.photo_name}` : ''
              }`}
            />
          )}
        </div>

        <div className="sst-case-route">
          <span className="stat-label">Ruta del caso</span>
          <div className="sst-case-route__stops">
            <span className="sst-case-route__stop">
              {areaLabel(currentCase.origin_area)}
            </span>
            {(detail.transfers ?? []).map((transfer) => (
              <span key={transfer.id} className="sst-case-route__step">
                <span aria-hidden="true">→</span>
                <span className="sst-case-route__stop">
                  {areaLabel(transfer.to_area)}
                </span>
              </span>
            ))}
            {currentCase.current_area !== currentCase.origin_area &&
              !(detail.transfers ?? []).some(
                (transfer) => transfer.to_area === currentCase.current_area,
              ) && (
                <span className="sst-case-route__step">
                  <span aria-hidden="true">→</span>
                  <span className="sst-case-route__stop">
                    {areaLabel(currentCase.current_area)}
                  </span>
                </span>
              )}
          </div>
        </div>

        <div className="sst-case-detail__grid">
          <section>
            <h4>Historial y comentarios</h4>
            {(detail.activities ?? []).length === 0 ? (
              <p className="table-secondary">Sin movimientos registrados.</p>
            ) : (
              <ol className="sst-case-timeline">
                {detail.activities.map((activity) => (
                  <li key={activity.id}>
                    <div className="sst-case-timeline__head">
                      <strong>
                        {activity.kind === 'transfer'
                          ? `Remisión ${areaLabel(
                              activity.from_area ?? '',
                            )} → ${areaLabel(activity.to_area ?? '')}`
                          : activity.kind === 'creation'
                            ? 'Creación del caso'
                            : activity.kind === 'status'
                              ? 'Cambio de estado'
                              : activity.kind === 'resolution'
                                ? 'Solución registrada'
                                : 'Comentario'}
                      </strong>
                      <span>{formatDateTime(activity.created_at)}</span>
                    </div>
                    {activity.body && <p>{activity.body}</p>}
                    <span className="table-secondary">
                      {activity.author_name ?? 'Usuario'}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h4>Remisiones registradas</h4>
            {(detail.transfers ?? []).length === 0 ? (
              <p className="table-secondary">
                El caso aún no se ha remitido a otra área.
              </p>
            ) : (
              <ul className="sst-case-transfers">
                {detail.transfers.map((transfer) => (
                  <li key={transfer.id}>
                    <strong>
                      {areaLabel(transfer.from_area)} →{' '}
                      {areaLabel(transfer.to_area)}
                    </strong>
                    <span>{transfer.reason}</span>
                    {transfer.notes && <p>{transfer.notes}</p>}
                    <small>
                      {formatDateTime(transfer.created_at)} ·{' '}
                      {transfer.transferred_by_name ?? 'Usuario'}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="sst-case-actions">
          <h4>Seguimiento</h4>
          <label className="field">
            <span>Comentario</span>
            <textarea
              className="input"
              rows={3}
              value={management.comment}
              onChange={(event) =>
                setManagement((current) => ({
                  ...current,
                  comment: event.target.value,
                }))
              }
              placeholder="Agrega información para el área o para el solicitante."
            />
          </label>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              disabled={saving || management.comment.trim().length < 2}
              onClick={() => void addComment()}
            >
              Agregar comentario
            </button>
          </div>

          {canManage && (
            <div className="sst-case-manage">
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Estado</span>
                  <select
                    className="input"
                    value={management.status}
                    onChange={(event) =>
                      setManagement((current) => ({
                        ...current,
                        status: event.target.value as SstCaseStatus,
                      }))
                    }
                  >
                    {Object.entries(CASE_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Solución o cierre</span>
                  <textarea
                    className="input"
                    rows={3}
                    value={management.resolution}
                    onChange={(event) =>
                      setManagement((current) => ({
                        ...current,
                        resolution: event.target.value,
                      }))
                    }
                    placeholder="Obligatorio para resolver o cerrar."
                  />
                </label>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={saving}
                  onClick={() => void saveManagement()}
                >
                  Guardar gestión
                </button>
              </div>
            </div>
          )}

          {canTransfer && (
            <div className="sst-case-transfer">
              <h4>Remitir a otra área</h4>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Área de destino</span>
                  <select
                    className="input"
                    value={management.transferArea}
                    onChange={(event) =>
                      setManagement((current) => ({
                        ...current,
                        transferArea: event.target.value as SstCaseArea | '',
                      }))
                    }
                  >
                    <option value="">Selecciona el área</option>
                    {targetAreas.map((area) => (
                      <option key={area} value={area}>
                        {areaLabel(area)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Motivo de la remisión</span>
                  <input
                    className="input"
                    value={management.transferReason}
                    onChange={(event) =>
                      setManagement((current) => ({
                        ...current,
                        transferReason: event.target.value,
                      }))
                    }
                    placeholder="Ej. No es reparable; verificar inventario."
                  />
                </label>
              </div>
              <label className="field">
                <span>Notas para el área de destino</span>
                <textarea
                  className="input"
                  rows={3}
                  value={management.transferNotes}
                  onChange={(event) =>
                    setManagement((current) => ({
                      ...current,
                      transferNotes: event.target.value,
                    }))
                  }
                />
              </label>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={saving}
                  onClick={() => void transferCurrentCase()}
                >
                  Remitir caso
                </button>
              </div>
            </div>
          )}

          {!canManage && !canTransfer && (
            <p className="table-secondary">
              Puedes comentar el caso y seguir su estado. La gestión y las
              remisiones las realiza el área responsable.
            </p>
          )}
        </section>
      </div>

      {isFetching && (
        <p className="table-secondary" role="status">
          Actualizando el caso…
        </p>
      )}
    </section>
  );
}
