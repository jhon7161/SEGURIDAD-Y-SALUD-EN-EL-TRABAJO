import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateUploadUrlMutation,
  useUploadCommitteeActMutation,
  type Committee,
  type CommitteeAct,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';

interface CommitteeActaPanelProps {
  committee: Committee;
  act: CommitteeAct;
  canManage: boolean;
}

export function CommitteeActaPanel({
  committee,
  act,
  canManage,
}: CommitteeActaPanelProps) {
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [uploadAct] = useUploadCommitteeActMutation();

  function handlePrint() {
    const popup = window.open('', '_blank', 'width=900,height=700');
    if (!popup) return;
    popup.document.write(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${act.act_number}</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:38px;line-height:1.55;color:#111}pre{white-space:pre-wrap;font-family:inherit;font-size:13px}h1{font-size:18px}</style></head><body><pre>${act.content
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</pre></body></html>`,
    );
    popup.document.close();
    popup.focus();
    popup.print();
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('El acta firmada debe ser un PDF.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const upload = await createUploadUrl({
        purpose: 'committee_act',
        committee_id: committee.id,
        file_name: file.name,
        mime_type: 'application/pdf',
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, file);
      await uploadAct({
        id: committee.id,
        body: {
          file_path: upload.path,
          file_name: file.name,
          act_id: act.id,
        },
      }).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  }

  const isVotingAct = act.act_type === 'votacion';
  const isMeetingAct = act.act_type === 'reunion';

  return (
    <section className="committee-acta" id={`committee-act-${act.id}`}>
      <div className="committee-section-heading">
        <div>
          <span className="eyebrow">
            {isVotingAct
              ? 'Acta de escrutinio'
              : isMeetingAct
                ? 'Acta de reunión'
                : 'Acta de conformación'}
          </span>
          <h3>{act.act_number}</h3>
          <p>
            {act.act_date} · {act.title}
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={handlePrint}
          >
            Descargar / imprimir acta
          </button>
          {act.file_url && (
            <a
              className="button button--ghost button--small"
              href={act.file_url}
              target="_blank"
              rel="noreferrer"
            >
              Abrir PDF firmado
            </a>
          )}
        </div>
      </div>

      {act.integrity_hash && (
        <div className="committee-evidence-hash">
          <span className="stat-label">Huella SHA-256 del registro</span>
          <code>{act.integrity_hash}</code>
        </div>
      )}

      <pre className="committee-act-text">{act.content}</pre>

      {canManage && !isVotingAct && (
        <div className="committee-act-upload">
          <label className="field">
            <span>Cargar acta firmada en PDF (opcional)</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) => void handleUpload(event)}
              disabled={uploading}
            />
            <small className="committee-help">
              {isMeetingAct
                ? 'El acta de la reunión ya quedó generada y guardada automáticamente. La carga del PDF firmado es opcional.'
                : 'El acta y el escrutinio ya quedaron generados y guardados automáticamente. La carga del PDF firmado es opcional y no reemplaza el conteo digital.'}
            </small>
          </label>
          {uploading && <span className="committee-help">Cargando acta…</span>}
        </div>
      )}

      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
    </section>
  );
}
