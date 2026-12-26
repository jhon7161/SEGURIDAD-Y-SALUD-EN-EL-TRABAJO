import { Subnav } from '../../../components/Subnav';
import { RecordViews } from '../RecordViews';
import { confirmAction } from '../../../lib/confirm';
import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { formatDateTime } from '../../../lib/format';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateSstCommunicationChannelMutation,
  useDeleteSstCommunicationChannelMutation,
  useGetSstCommunicationChannelsQuery,
  useGetSstCommunicationReportsQuery,
  useUpdateSstCommunicationChannelMutation,
  useUpdateSstCommunicationReportMutation,
  type SstCommunicationChannel,
  type SstCommunicationChannelKind,
  type SstCommunicationReport,
  type SstCommunicationReportStatus,
} from '../../api/tenantApi';

const KIND_LABELS: Record<SstCommunicationChannelKind, string> = {
  email: 'Correo',
  whatsapp: 'WhatsApp',
  phone: 'Teléfono',
  internal: 'Canal interno',
  other: 'Otro',
};

const STATUS_LABELS: Record<SstCommunicationReportStatus, string> = {
  open: 'Abierto',
  in_progress: 'En seguimiento',
  closed: 'Cerrado',
};

const STATUS_CLASSES: Record<SstCommunicationReportStatus, string> = {
  open: 'badge badge--self-pending',
  in_progress: 'badge badge--self-partial',
  closed: 'badge badge--self-compliant',
};

function channelHref(channel: SstCommunicationChannel): string | null {
  if (!channel.is_active) return null;
  if (channel.kind === 'email') return `mailto:${channel.value}`;
  if (channel.kind === 'phone')
    return `tel:${channel.value.replace(/\s+/g, '')}`;
  if (channel.kind === 'whatsapp') {
    const digits = channel.value.replace(/[^\d]/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  }
  return null;
}

interface SstCommunicationPanelProps {
  canManage: boolean;
}

export function SstCommunicationPanel({
  canManage,
}: SstCommunicationPanelProps) {
  const { data: channelsData, isLoading: loadingChannels } =
    useGetSstCommunicationChannelsQuery();
  const [statusFilter, setStatusFilter] = useState<
    SstCommunicationReportStatus | ''
  >('');
  const { data: reportsData, isLoading: loadingReports } =
    useGetSstCommunicationReportsQuery(
      statusFilter ? { status: statusFilter } : undefined,
      { skip: !canManage, refetchOnMountOrArgChange: true },
    );
  const [createChannel, createState] =
    useCreateSstCommunicationChannelMutation();
  const [updateChannel, updateState] =
    useUpdateSstCommunicationChannelMutation();
  const [deleteChannel] = useDeleteSstCommunicationChannelMutation();
  const [updateReport, updateReportState] =
    useUpdateSstCommunicationReportMutation();

  const [tab, setTab] = useState<'channels' | 'reports'>('channels');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    kind: SstCommunicationChannelKind;
    label: string;
    value: string;
    description: string;
  }>({
    kind: 'email',
    label: '',
    value: '',
    description: '',
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const channels = channelsData?.items ?? [];
  const reports = reportsData?.items ?? [];
  const saving =
    createState.isLoading ||
    updateState.isLoading ||
    updateReportState.isLoading;

  function resetForm() {
    setEditingId(null);
    setForm({ kind: 'email', label: '', value: '', description: '' });
  }

  function startEdit(channel: SstCommunicationChannel) {
    setEditingId(channel.id);
    setForm({
      kind: channel.kind,
      label: channel.label,
      value: channel.value,
      description: channel.description ?? '',
    });
    setTab('channels');
    setNotice(null);
    setError(null);
  }

  async function saveChannel(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.label.trim() || !form.value.trim()) {
      setError('Escribe el nombre y el dato de contacto del canal.');
      return;
    }
    try {
      if (editingId) {
        await updateChannel({
          id: editingId,
          kind: form.kind,
          label: form.label.trim(),
          value: form.value.trim(),
          description: form.description.trim() || null,
        }).unwrap();
        setNotice('Canal actualizado.');
      } else {
        await createChannel({
          kind: form.kind,
          label: form.label.trim(),
          value: form.value.trim(),
          description: form.description.trim() || null,
        }).unwrap();
        setNotice('Canal agregado. Ya está disponible para los colaboradores.');
      }
      resetForm();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el canal.'));
    }
  }

  async function toggleChannel(channel: SstCommunicationChannel) {
    setError(null);
    try {
      await updateChannel({
        id: channel.id,
        is_active: !channel.is_active,
      }).unwrap();
      setNotice(
        channel.is_active
          ? 'Canal desactivado para los colaboradores.'
          : 'Canal activado.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el canal.'));
    }
  }

  async function removeChannel(channel: SstCommunicationChannel) {
    if (channel.is_default) return;
    if (!(await confirmAction(`¿Eliminar el canal "${channel.label}"?`)))
      return;
    setError(null);
    try {
      await deleteChannel(channel.id).unwrap();
      setNotice('Canal eliminado.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el canal.'));
    }
  }

  const activeReports = reports.filter(
    (report) => report.status !== 'closed',
  ).length;

  return (
    <section
      className="form-section standard-panel communication-panel"
      aria-labelledby="sst-communication-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="eyebrow">SG-SST · Estándar 2.8.1</span>
          <h3 id="sst-communication-title">
            Canales de comunicación y auto reporte
          </h3>
          <p>
            Configura los medios que verán los colaboradores para comunicarse
            con SST y reportar condiciones o actos inseguros. El canal interno
            queda disponible por defecto y registra el seguimiento en la app.
          </p>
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

      <Subnav>
        <div className="tab-row" role="tablist" aria-label="Comunicación SST">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'channels'}
            className={`tab${tab === 'channels' ? ' tab--active' : ''}`}
            onClick={() => setTab('channels')}
          >
            Canales
            <span className="tab-count">{channels.length}</span>
          </button>
          {canManage && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'reports'}
              className={`tab${tab === 'reports' ? ' tab--active' : ''}`}
              onClick={() => setTab('reports')}
            >
              Reportes SST
              {activeReports > 0 && (
                <span className="tab-count">{activeReports}</span>
              )}
            </button>
          )}
        </div>
      </Subnav>

      {tab === 'channels' && (
        <>
          {canManage && (
            <form className="communication-channel-form" onSubmit={saveChannel}>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Tipo de canal</span>
                  <select
                    className="input"
                    value={form.kind}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        kind: event.target.value as SstCommunicationChannelKind,
                      }))
                    }
                  >
                    {Object.entries(KIND_LABELS)
                      .filter(([kind]) => kind !== 'internal' || editingId)
                      .map(([kind, label]) => (
                        <option key={kind} value={kind}>
                          {label}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  <span>Nombre del canal</span>
                  <input
                    className="input"
                    value={form.label}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        label: event.target.value,
                      }))
                    }
                    placeholder="Ej. Línea SST, WhatsApp de bienestar"
                  />
                </label>
                <label className="field">
                  <span>Dato de contacto</span>
                  <input
                    className="input"
                    value={form.value}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        value: event.target.value,
                      }))
                    }
                    placeholder="correo@empresa.com, +57 300 000 0000"
                  />
                </label>
                <label className="field">
                  <span>Descripción</span>
                  <input
                    className="input"
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    placeholder="¿Para qué sirve este canal?"
                  />
                </label>
              </div>
              <div className="row-actions">
                <button
                  type="submit"
                  className="button button--primary button--small"
                  disabled={saving}
                >
                  {saving
                    ? 'Guardando…'
                    : editingId
                      ? 'Guardar cambios'
                      : 'Agregar canal'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={resetForm}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          )}

          {loadingChannels ? (
            <p className="table-secondary">Cargando canales…</p>
          ) : channels.length === 0 ? (
            <p className="table-secondary">
              No hay canales configurados. Agrega el primero para que los
              colaboradores puedan comunicarse con SST.
            </p>
          ) : (
            <RecordViews
              title="Canales de comunicación"
              grid="communication-channel-grid"
              columns={['Tipo', 'Canal', 'Contacto', 'Descripción', 'Acciones']}
            >
              {(matrix) =>
                channels.map((channel) => {
                  const href = channelHref(channel);
                  const cellTipo = (
                    <div className="communication-channel-card__head">
                      <span className="badge badge--none">
                        {KIND_LABELS[channel.kind]}
                      </span>
                      {channel.is_default && (
                        <span className="badge badge--active">Por defecto</span>
                      )}
                    </div>
                  );
                  const cellCanal = <strong>{channel.label}</strong>;
                  const cellContacto = href ? (
                    <a
                      className="communication-channel-card__value"
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {channel.value}
                    </a>
                  ) : (
                    <span className="communication-channel-card__value">
                      {channel.value}
                    </span>
                  );
                  const cellDescripcion = channel.description && (
                    <p className="table-secondary">{channel.description}</p>
                  );
                  const cellAcciones = canManage && (
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => startEdit(channel)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => void toggleChannel(channel)}
                      >
                        {channel.is_active ? 'Desactivar' : 'Activar'}
                      </button>
                      {!channel.is_default && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => void removeChannel(channel)}
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  );
                  return matrix ? (
                    <tr key={channel.id}>
                      <td>{cellTipo}</td>
                      <td>{cellCanal}</td>
                      <td>{cellContacto}</td>
                      <td>{cellDescripcion}</td>
                      <td>{cellAcciones}</td>
                    </tr>
                  ) : (
                    <article
                      key={channel.id}
                      className={`communication-channel-card${
                        channel.is_active
                          ? ''
                          : ' communication-channel-card--inactive'
                      }`}
                    >
                      {cellTipo}
                      {cellCanal}
                      {cellContacto}
                      {cellDescripcion}
                      {cellAcciones}
                    </article>
                  );
                })
              }
            </RecordViews>
          )}
        </>
      )}

      {tab === 'reports' && canManage && (
        <div className="communication-reports">
          <p className="table-secondary">
            Estos reportes son de SST. Si la situación debe pasar a TIC,
            Mantenimiento, Activos fijos o Compras, usa el canal de casos por
            áreas.
          </p>
          <div className="row-actions">
            <label className="field field--compact">
              <span>Estado</span>
              <select
                className="input"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value as SstCommunicationReportStatus | '',
                  )
                }
              >
                <option value="">Todos</option>
                <option value="open">Abiertos</option>
                <option value="in_progress">En seguimiento</option>
                <option value="closed">Cerrados</option>
              </select>
            </label>
          </div>
          {loadingReports ? (
            <p className="table-secondary">Cargando reportes…</p>
          ) : reports.length === 0 ? (
            <p className="table-secondary">
              Aún no hay reportes internos de los colaboradores.
            </p>
          ) : (
            <div className="communication-report-list">
              {reports.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  saving={saving}
                  onSave={(status, response) =>
                    updateReport({ id: report.id, status, response })
                      .unwrap()
                      .then(() =>
                        setNotice('Seguimiento del reporte actualizado.'),
                      )
                      .catch((err) =>
                        setError(
                          queryErrorMessage(
                            err,
                            'No se pudo actualizar el reporte.',
                          ),
                        ),
                      )
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ReportCard({
  report,
  saving,
  onSave,
}: {
  report: SstCommunicationReport;
  saving: boolean;
  onSave: (
    status: SstCommunicationReportStatus,
    response: string,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(report.status);
  const [response, setResponse] = useState(report.response ?? '');
  const [open, setOpen] = useState(false);

  return (
    <article className="communication-report">
      <div className="communication-report__head">
        <div>
          <strong>{report.subject}</strong>
          <span className="table-secondary">
            {report.employee_name} · {report.document_number ?? 'Sin documento'}{' '}
            · {report.site_name ?? 'Sin sede'} ·{' '}
            {formatDateTime(report.created_at)}
          </span>
        </div>
        <span className={STATUS_CLASSES[report.status]}>
          {STATUS_LABELS[report.status]}
        </span>
      </div>
      <p>{report.description}</p>
      <div className="communication-report__meta">
        <span>Canal: {report.channel_label ?? 'Canal interno'}</span>
        {report.responded_at && (
          <span>Respondido: {formatDateTime(report.responded_at)}</span>
        )}
      </div>
      {report.response && !open && (
        <p className="communication-report__response">
          <strong>Respuesta SST:</strong> {report.response}
        </p>
      )}
      <div className="row-actions">
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Ocultar seguimiento' : 'Gestionar seguimiento'}
        </button>
      </div>
      {open && (
        <div className="communication-report__form">
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as SstCommunicationReportStatus)
              }
            >
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Respuesta o acción</span>
            <textarea
              className="input"
              rows={3}
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder="Describe la gestión realizada y la respuesta al colaborador."
            />
          </label>
          <div className="row-actions">
            <button
              type="button"
              className="button button--primary button--small"
              disabled={saving}
              onClick={() => void onSave(status, response)}
            >
              {saving ? 'Guardando…' : 'Guardar seguimiento'}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
