import { useEffect, useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyEvidenceMutation,
  useCreateUploadUrlMutation,
  type EmergencyEvidenceType,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';

type TargetType = 'plan' | 'brigade' | 'member' | 'drill';

interface EmergencyEvidenceDialogProps {
  open: boolean;
  targetType: TargetType;
  targetId: string;
  evidenceType: EmergencyEvidenceType;
  defaultTitle: string;
  subtitle?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const EVIDENCE_LABELS: Record<EmergencyEvidenceType, string> = {
  plan_document: 'Documento del plan',
  brigade_act: 'Acta de conformación',
  course_certificate: 'Certificado de curso',
  drill_evidence: 'Evidencia de simulacro',
  real_emergency_evidence: 'Evidencia de emergencia real',
  other: 'Otra evidencia',
};

export function EmergencyEvidenceDialog({
  open,
  targetType,
  targetId,
  evidenceType,
  defaultTitle,
  subtitle,
  onClose,
  onSaved,
}: EmergencyEvidenceDialogProps) {
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [createEvidence, { isLoading: saving }] =
    useCreateEmergencyEvidenceMutation();
  const [title, setTitle] = useState(defaultTitle);
  const [courseName, setCourseName] = useState('');
  const [issuedAt, setIssuedAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setCourseName('');
    setIssuedAt('');
    setExpiresAt('');
    setNotes('');
    setFile(null);
    setError(null);
  }, [open, defaultTitle]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!file) {
      setError('Selecciona el archivo de evidencia.');
      return;
    }
    if (file.size > 10_485_760) {
      setError('El archivo no puede superar 10 MB.');
      return;
    }
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('El archivo debe ser PDF, PNG, JPG o WEBP.');
      return;
    }
    try {
      const upload = await createUploadUrl({
        purpose: 'emergency_evidence',
        target_type: targetType,
        target_id: targetId,
        file_name: file.name,
        mime_type: file.type as
          | 'application/pdf'
          | 'image/png'
          | 'image/jpeg'
          | 'image/webp',
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, file);
      const target =
        targetType === 'plan'
          ? { plan_id: targetId }
          : targetType === 'brigade'
            ? { brigade_id: targetId }
            : targetType === 'member'
              ? { member_id: targetId }
              : { drill_id: targetId };
      await createEvidence({
        ...target,
        evidence_type: evidenceType,
        title: title.trim() || defaultTitle,
        course_name: courseName.trim() || null,
        file_path: upload.path,
        file_name: file.name,
        issued_at: issuedAt || null,
        expires_at: expiresAt || null,
        notes: notes.trim() || null,
      }).unwrap();
      onSaved('Evidencia cargada correctamente.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cargar la evidencia.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title={EVIDENCE_LABELS[evidenceType]}
      eyebrow="SST · Evidencias de emergencias"
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        {subtitle && <p className="table-secondary">{subtitle}</p>}
        <label className="field">
          <span>Título</span>
          <input
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </label>
        {evidenceType === 'course_certificate' && (
          <>
            <label className="field">
              <span>Curso o capacitación</span>
              <input
                className="input"
                value={courseName}
                onChange={(event) => setCourseName(event.target.value)}
                placeholder="Ej. Primeros auxilios básicos"
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Fecha de expedición</span>
                <input
                  className="input"
                  type="date"
                  value={issuedAt}
                  onChange={(event) => setIssuedAt(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Vence el</span>
                <input
                  className="input"
                  type="date"
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              </label>
            </div>
          </>
        )}
        <label className="field">
          <span>Archivo (PDF o imagen, máx. 10 MB)</span>
          <input
            className="input"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </label>
        <label className="field">
          <span>Notas</span>
          <textarea
            className="input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
          />
        </label>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={saving}
          >
            {saving ? 'Cargando…' : 'Cargar evidencia'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
