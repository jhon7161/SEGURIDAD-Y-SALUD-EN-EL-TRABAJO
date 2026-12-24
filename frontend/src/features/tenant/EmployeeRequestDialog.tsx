import { useEffect, useRef, useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateEmployeeRequestMutation,
  useCreateUploadUrlMutation,
  type EmployeeRequestType,
} from '../api/tenantApi';
import { allowedMime, uploadFileToSignedUrl } from './files';
import { employeeRequestTypeLabels } from './labels';

interface EmployeeRequestDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const REQUEST_TYPES: EmployeeRequestType[] = [
  'incapacidad',
  'licencia',
  'permiso',
  'vacaciones',
  'soat',
  'calamidad',
  'otro',
];

function today(): string {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 10);
}

export function EmployeeRequestDialog({
  open,
  onClose,
  onCreated,
}: EmployeeRequestDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [createEmployeeRequest, { isLoading: creating }] =
    useCreateEmployeeRequestMutation();

  const [requestType, setRequestType] =
    useState<EmployeeRequestType>('incapacidad');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRequestType('incapacidad');
    setSubject('');
    setDescription('');
    setStartDate(today());
    setEndDate('');
    setFile(null);
    setError(null);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }, [open]);

  const busy = creating || uploading;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (!startDate) {
      setError('Indica la fecha de inicio de la novedad.');
      return;
    }
    if (endDate && endDate < startDate) {
      setError('La fecha final no puede ser anterior a la fecha inicial.');
      return;
    }
    if (!file) {
      setError('Adjunta el documento de soporte de la novedad.');
      return;
    }

    const mime = allowedMime(file);
    if (!mime) {
      setError('Solo se permiten archivos PDF, PNG, JPG o WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('El documento supera el límite de 10 MB.');
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const upload = await createUploadUrl({
        purpose: 'employee_request',
        file_name: file.name,
        mime_type: mime,
        size_bytes: file.size,
      }).unwrap();

      await uploadFileToSignedUrl(upload, file);

      await createEmployeeRequest({
        request_type: requestType,
        subject: subject.trim() || undefined,
        description: description.trim() || undefined,
        start_date: startDate,
        end_date: endDate || null,
        document_path: upload.path,
        document_name: file.name,
        document_mime: mime,
        document_size: file.size,
      }).unwrap();

      onCreated();
      onClose();
    } catch (submitError) {
      setError(
        queryErrorMessage(
          submitError,
          'No se pudo registrar la novedad. Inténtalo de nuevo.',
        ),
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Reportar una novedad"
      eyebrow="Novedades"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <p className="invitation-copy">
          Tu coordinador recibirá una alerta con el documento adjunto y podrá
          aprobar o rechazar la novedad. Verás su respuesta en esta página.
        </p>

        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>Detalle de la novedad</h3>
            <p>
              Registra incapacidades, licencias, permisos, vacaciones, casos
              SOAT o calamidad. La fecha de inicio es obligatoria.
            </p>
          </div>

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Tipo de novedad *</span>
              <select
                className="input select"
                value={requestType}
                onChange={(event) =>
                  setRequestType(event.target.value as EmployeeRequestType)
                }
              >
                {REQUEST_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {employeeRequestTypeLabels[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Asunto</span>
              <input
                className="input"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Ej. Incapacidad por cirugía"
                maxLength={180}
              />
            </label>
            <label className="field">
              <span>Fecha de inicio *</span>
              <input
                className="input"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Fecha final</span>
              <input
                className="input"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
            <label className="field field--span-2">
              <span>Descripción</span>
              <textarea
                className="input textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Contexto adicional para tu coordinador (opcional)."
                maxLength={1500}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>Documento de soporte *</h3>
            <p>
              Adjunta el certificado de incapacidad, la licencia o el soporte
              correspondiente. Formatos PDF, PNG, JPG o WEBP, máximo 10 MB.
            </p>
          </div>

          <label className="field">
            <span>Archivo</span>
            <input
              ref={fileRef}
              className="input"
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(event) =>
                setFile(event.target.files?.[0] ?? null)
              }
              required
            />
            <span className="field-hint">
              {file
                ? `Seleccionado: ${file.name}`
                : 'El documento es obligatorio para radicar la novedad.'}
            </span>
          </label>
        </fieldset>

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={busy}
          >
            {uploading || creating ? 'Radicando…' : 'Radicar novedad'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
