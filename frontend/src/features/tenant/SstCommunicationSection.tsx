import { useMemo, useState } from 'react';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import {
  useCreateSstCommunicationReportMutation,
  useGetMySstCommunicationReportsQuery,
  useGetSstCommunicationChannelsQuery,
  type SstCommunicationChannel,
  type SstCommunicationChannelKind,
  type SstCommunicationReportStatus,
} from '../api/tenantApi';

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
  if (channel.kind === 'email') return `mailto:${channel.value}`;
  if (channel.kind === 'phone') return `tel:${channel.value.replace(/\s+/g, '')}`;
  if (channel.kind === 'whatsapp') {
    const digits = channel.value.replace(/[^\d]/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  }
  return null;
}

export function SstCommunicationSection() {
  const {
    currentData: channelsData, isLoading: loadingChannels,
    isError: channelsError, refetch: retryChannels,
  } = useGetSstCommunicationChannelsQuery();
  const {
    currentData: reportsData, isLoading: loadingReports,
    isError: reportsError, refetch: retryReports,
  } = useGetMySstCommunicationReportsQuery();
  const [createReport, createState] =
    useCreateSstCommunicationReportMutation();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const channels = useMemo(
    () => channelsError ? [] : (channelsData?.items ?? []).filter((channel) => channel.is_active),
    [channelsData, channelsError],
  );
  const reports = reportsData?.items ?? [];
  const internalChannel = useMemo(
    () => channels.find((channel) => channel.is_default && channel.kind === 'internal'),
    [channels],
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (!internalChannel) {
      setError('SST aún no ha configurado el canal interno de reportes.');
      return;
    }
    if (subject.trim().length < 3 || description.trim().length < 5) {
      setError('Escribe un asunto y una descripción del reporte.');
      return;
    }
    try {
      await createReport({
        channel_id: internalChannel.id,
        subject: subject.trim(),
        description: description.trim(),
      }).unwrap();
      setSubject('');
      setDescription('');
      setNotice(
        'Reporte enviado. SST podrá revisarlo y responder por este mismo canal.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo enviar el reporte.'));
    }
  }

  return (
    <section
      className="form-section sst-communication-section"
      aria-labelledby="my-sst-communication-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="eyebrow">SG-SST · Estándar 2.8.1</span>
          <h2 id="my-sst-communication-title">
            Canales de comunicación y auto reporte
          </h2>
          <p>
            Usa estos canales para comunicarte con SST. El canal interno queda
            registrado en la app para que puedas hacer seguimiento a tu reporte.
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

      {loadingChannels ? (
        <p className="table-secondary">Cargando canales de SST…</p>
      ) : channelsError ? (
        <Alert tone="error">
          No se pudieron consultar los canales de SST.{' '}
          <button type="button" className="button button--small" onClick={() => void retryChannels()}>
            Reintentar
          </button>
        </Alert>
      ) : channels.length === 0 ? (
        <p className="table-secondary">
          SST aún no ha publicado canales de comunicación.
        </p>
      ) : (
        <div className="communication-channel-grid">
          {channels.map((channel) => {
            const href = channelHref(channel);
            return (
              <article key={channel.id} className="communication-channel-card">
                <div className="communication-channel-card__head">
                  <span className="badge badge--none">
                    {KIND_LABELS[channel.kind]}
                  </span>
                  {channel.is_default && (
                    <span className="badge badge--active">Reporte interno</span>
                  )}
                </div>
                <strong>{channel.label}</strong>
                {href ? (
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
                )}
                {channel.description && (
                  <p className="table-secondary">{channel.description}</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!internalChannel && channels.length > 0 && (
        <p className="table-secondary">
          El reporte interno está desactivado. Puedes usar los canales publicados por SST.
        </p>
      )}

      {internalChannel && (
        <form className="communication-channel-form" onSubmit={submit}>
          <div className="form-section-heading">
            <h3>Enviar un reporte interno</h3>
            <p>
              Se registrará en <strong>{internalChannel.label}</strong>. SST
              podrá responder y cambiar el estado; verás la respuesta aquí.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Asunto</span>
              <input
                className="input"
                maxLength={200}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Ej. Cable suelto en el pasillo"
              />
            </label>
            <label className="field">
              <span>Descripción</span>
              <textarea
                className="input"
                rows={3}
                maxLength={3000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe la condición o acto inseguro y el lugar."
              />
            </label>
          </div>
          <div className="row-actions">
            <button
              type="submit"
              className="button button--primary button--small"
              disabled={createState.isLoading}
            >
              {createState.isLoading ? 'Enviando…' : 'Enviar reporte'}
            </button>
          </div>
        </form>
      )}

      <div className="communication-reports">
        <div className="form-section-heading">
          <h3>Mis reportes</h3>
          <p>Seguimiento de los reportes que enviaste por el canal interno.</p>
        </div>
        {loadingReports ? (
          <p className="table-secondary">Cargando tus reportes…</p>
        ) : reportsError ? (
          <Alert tone="error">
            No se pudieron consultar tus reportes.{' '}
            <button type="button" className="button button--small" onClick={() => void retryReports()}>
              Reintentar
            </button>
          </Alert>
        ) : reports.length === 0 ? (
          <p className="table-secondary">Aún no has enviado reportes.</p>
        ) : (
          <div className="communication-report-list">
            {reports.map((report) => (
              <article key={report.id} className="communication-report">
                <div className="communication-report__head">
                  <div>
                    <strong>{report.subject}</strong>
                    <span className="table-secondary">
                      {formatDateTime(report.created_at)} ·{' '}
                      {report.channel_label ?? 'Canal interno'}
                    </span>
                  </div>
                  <span className={STATUS_CLASSES[report.status]}>
                    {STATUS_LABELS[report.status]}
                  </span>
                </div>
                <p>{report.description}</p>
                {report.response && (
                  <p className="communication-report__response">
                    <strong>Respuesta de SST:</strong> {report.response}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
