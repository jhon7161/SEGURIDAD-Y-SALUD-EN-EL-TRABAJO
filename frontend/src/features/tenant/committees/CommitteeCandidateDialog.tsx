import { useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateCommitteeCandidateMutation,
  useCreateUploadUrlMutation,
  useGetEmployeesQuery,
  type Committee,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';

interface CommitteeCandidateDialogProps {
  open: boolean;
  committee: Committee;
  isManager: boolean;
  myEmployeeId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CommitteeCandidateDialog({
  open,
  committee,
  isManager,
  myEmployeeId,
  onClose,
  onSaved,
}: CommitteeCandidateDialogProps) {
  const [employeeId, setEmployeeId] = useState(myEmployeeId ?? '');
  const [bio, setBio] = useState('');
  const [motivation, setMotivation] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [eligibility, setEligibility] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: employeesData } = useGetEmployeesQuery(undefined, {
    skip: !isManager,
  });
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [createCandidate] = useCreateCommitteeCandidateMutation();

  const candidateIds = useMemo(
    () => new Set(committee.candidates.map((candidate) => candidate.employee_id)),
    [committee.candidates],
  );
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      !candidateIds.has(employee.id) &&
      !['terminated', 'inactive'].includes(employee.employment_status),
  );

  const preview = photo ? URL.createObjectURL(photo) : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const targetEmployeeId = isManager ? employeeId : myEmployeeId;
    if (!targetEmployeeId) {
      setError('Selecciona el colaborador que se postula.');
      return;
    }
    if (committee.type === 'convivencia' && !eligibility) {
      setError(
        'Debes aceptar la declaración de elegibilidad del Comité de Convivencia.',
      );
      return;
    }

    setSaving(true);
    try {
      let photoPath: string | null = null;
      if (photo) {
        if (!photo.type.startsWith('image/')) {
          throw new Error('La foto debe ser una imagen PNG, JPG o WEBP.');
        }
        const upload = await createUploadUrl({
          purpose: 'committee_candidate_photo',
          committee_id: committee.id,
          employee_id: targetEmployeeId,
          file_name: photo.name,
          mime_type: photo.type as 'image/png' | 'image/jpeg' | 'image/webp',
          size_bytes: photo.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, photo);
        photoPath = upload.path;
      }

      await createCandidate({
        id: committee.id,
        body: {
          employee_id: isManager ? targetEmployeeId : undefined,
          photo_path: photoPath,
          photo_file_name: photo?.name ?? null,
          bio: bio.trim() || null,
          motivation: motivation.trim() || null,
          eligibility_declared: eligibility,
        },
      }).unwrap();
      onSaved();
      onClose();
    } catch (err) {
      setError(queryErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FullScreenView
      open={open}
      title={isManager ? 'Agregar candidato' : 'Postularme al comité'}
      eyebrow={committee.short_label}
      onClose={onClose}
      wide
    >
      <form className="committee-form" onSubmit={handleSubmit}>
        <Alert tone="info">
          {isManager
            ? 'Puedes postular a un colaborador activo. Luego deberás aprobar su candidatura antes de abrir la votación.'
            : 'Tu foto y tu propuesta aparecerán en el tarjetón que verán los trabajadores. La postulación queda sujeta a aprobación.'}
        </Alert>

        {isManager ? (
          <label className="field">
            <span>Colaborador *</span>
            <select
              className="input"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              required
            >
              <option value="">Selecciona un colaborador</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name} {employee.last_name ?? ''} ·{' '}
                  {employee.document_number}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Alert tone="info">
            Te postulas como representante de los trabajadores. El sistema
            tomará tu colaborador vinculado a la cuenta.
          </Alert>
        )}

        <div className="committee-photo-picker">
          <div className="committee-photo-preview">
            {preview ? (
              <img src={preview} alt="Vista previa de la foto" />
            ) : (
              <span>Foto</span>
            )}
          </div>
          <label className="field">
            <span>Foto del candidato</span>
            <input
              className="input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            />
            <small className="committee-help">
              PNG, JPG o WEBP. Máximo 5 MB. Se mostrará en el tarjetón.
            </small>
          </label>
        </div>

        <label className="field">
          <span>Perfil o experiencia</span>
          <textarea
            className="input"
            rows={3}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="Cuéntanos tu cargo, área y experiencia relevante para el comité."
            maxLength={2000}
          />
        </label>
        <label className="field">
          <span>Propuesta o motivación</span>
          <textarea
            className="input"
            rows={4}
            value={motivation}
            onChange={(event) => setMotivation(event.target.value)}
            placeholder="¿Qué quieres aportar al comité?"
            maxLength={2000}
          />
        </label>

        {committee.type === 'convivencia' && (
          <label className="committee-check">
            <input
              type="checkbox"
              checked={eligibility}
              onChange={(event) => setEligibility(event.target.checked)}
            />
            {isManager
              ? 'El colaborador declara que no tiene una queja de acoso laboral vigente ni ha sido víctima de acoso laboral en el año anterior a la conformación del comité, conforme a la Resolución 3461 de 2025.'
              : 'Declaro que no tengo una queja de acoso laboral vigente ni he sido víctima de acoso laboral en el año anterior a la conformación del comité, conforme a la Resolución 3461 de 2025.'}
          </label>
        )}

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={saving}
          >
            {saving ? 'Enviando…' : 'Enviar postulación'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
