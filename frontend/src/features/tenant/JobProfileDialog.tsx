import { useEffect, useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import { formatBytes } from '../../lib/format';
import {
  useCreateJobProfileMutation,
  useCreateUploadUrlMutation,
  useUpdateJobProfileMutation,
  type JobProfile,
  type JobProfileRequirementInput,
  type JobRequirementKind,
} from '../api/tenantApi';
import { uploadFileToSignedUrl } from './files';
import { requirementKindLabels } from './labels';
import { OpenFileButton } from './OpenFileButton';

interface JobProfileDialogProps {
  open: boolean;
  profile: JobProfile | null;
  onClose: () => void;
}

interface RequirementDraft {
  key: string;
  id?: string;
  name: string;
  kind: JobRequirementKind;
  description: string;
  is_required: boolean;
  validityMonths: string;
}

const KIND_OPTIONS: JobRequirementKind[] = [
  'diploma',
  'curso',
  'certificado',
  'experiencia',
  'otro',
];

function emptyRequirement(): RequirementDraft {
  return {
    key: crypto.randomUUID(),
    name: '',
    kind: 'diploma',
    description: '',
    is_required: true,
    validityMonths: '',
  };
}

export function JobProfileDialog({
  open,
  profile,
  onClose,
}: JobProfileDialogProps) {
  const [createJobProfile, { isLoading: creating }] =
    useCreateJobProfileMutation();
  const [updateJobProfile, { isLoading: updating }] =
    useUpdateJobProfileMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [requirements, setRequirements] = useState<RequirementDraft[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(profile?.name ?? '');
    setDescription(profile?.description ?? '');
    setIsActive(profile?.is_active ?? true);
    setRequirements(
      (profile?.requirements ?? []).map((requirement) => ({
        key: requirement.id,
        id: requirement.id,
        name: requirement.name,
        kind: requirement.kind,
        description: requirement.description ?? '',
        is_required: requirement.is_required,
        validityMonths:
          requirement.validity_months === null
            ? ''
            : String(requirement.validity_months),
      })),
    );
    setPdfFile(null);
    setRemovePdf(false);
    setError(null);
  }, [open, profile]);

  const busy = creating || updating || uploadingPdf;

  function updateRequirement(
    key: string,
    patch: Partial<RequirementDraft>,
  ): void {
    setRequirements((current) =>
      current.map((requirement) =>
        requirement.key === key ? { ...requirement, ...patch } : requirement,
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('El nombre del perfil debe tener al menos 2 caracteres.');
      return;
    }

    const cleaned: JobProfileRequirementInput[] = [];
    for (const [index, requirement] of requirements.entries()) {
      const requirementName = requirement.name.trim();
      if (requirementName.length < 2) {
        setError(
          'Cada requisito debe tener un nombre de al menos 2 caracteres.',
        );
        return;
      }
      const validity = requirement.validityMonths.trim();
      const parsedValidity = validity === '' ? null : Number(validity);
      if (
        parsedValidity !== null &&
        (!Number.isInteger(parsedValidity) ||
          parsedValidity < 1 ||
          parsedValidity > 120)
      ) {
        setError(
          'La vigencia debe ser un número entero de meses entre 1 y 120, o quedar vacía si no vence.',
        );
        return;
      }
      cleaned.push({
        id: requirement.id,
        name: requirementName,
        kind: requirement.kind,
        description: requirement.description.trim() || undefined,
        is_required: requirement.is_required,
        validity_months: parsedValidity,
        sort_order: index,
      });
    }

    if (pdfFile) {
      if (pdfFile.type !== 'application/pdf') {
        setError('El archivo del perfil debe ser un PDF.');
        return;
      }
      if (pdfFile.size > 10 * 1024 * 1024) {
        setError('El PDF del perfil supera el límite de 10 MB.');
        return;
      }
    }

    setError(null);
    setUploadingPdf(Boolean(pdfFile));

    try {
      let pdfPayload:
        | {
            pdf_path: string | null;
            pdf_file_name: string | null;
            pdf_size_bytes: number | null;
          }
        | null = null;

      if (pdfFile) {
        const upload = await createUploadUrl({
          purpose: 'job_profile_pdf',
          file_name: pdfFile.name,
          mime_type: 'application/pdf',
          size_bytes: pdfFile.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, pdfFile);
        pdfPayload = {
          pdf_path: upload.path,
          pdf_file_name: pdfFile.name,
          pdf_size_bytes: pdfFile.size,
        };
      } else if (removePdf) {
        pdfPayload = {
          pdf_path: null,
          pdf_file_name: null,
          pdf_size_bytes: null,
        };
      }

      if (profile) {
        await updateJobProfile({
          id: profile.id,
          body: {
            name: trimmedName,
            description: description.trim() || null,
            is_active: isActive,
            requirements: cleaned,
            ...(pdfPayload ?? {}),
          },
        }).unwrap();
      } else {
        await createJobProfile({
          name: trimmedName,
          description: description.trim() || undefined,
          is_active: isActive,
          requirements: cleaned,
          ...(pdfPayload?.pdf_path
            ? {
                pdf_path: pdfPayload.pdf_path,
                pdf_file_name: pdfPayload.pdf_file_name ?? undefined,
                pdf_size_bytes: pdfPayload.pdf_size_bytes ?? undefined,
              }
            : {}),
        }).unwrap();
      }

      onClose();
    } catch (submitError) {
      setError(queryErrorMessage(submitError));
    } finally {
      setUploadingPdf(false);
    }
  }

  return (
    <FullScreenView
      open={open}
      title={profile ? 'Editar perfil de cargo' : 'Nuevo perfil de cargo'}
      eyebrow="Perfiles de cargo"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>Datos del perfil</h3>
            <p>
              El perfil agrupa los diplomas, cursos y certificados que exige un
              cargo. Los requisitos se aplican automáticamente a todos los
              colaboradores asignados.
            </p>
          </div>

          <div className="form-grid form-grid--two">
            <label className="field field--span-2">
              <span>Nombre del perfil *</span>
              <input
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ej. Médico general"
                maxLength={160}
                autoFocus
                required
              />
            </label>
            <label className="field field--span-2">
              <span>Descripción</span>
              <textarea
                className="input textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Funciones, responsabilidades o contexto del cargo."
                maxLength={1000}
              />
            </label>
          </div>

          <label className="checkbox-field checkbox-field--inline">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            <span>Perfil activo para nuevas asignaciones</span>
          </label>
        </fieldset>

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>PDF del perfil de cargo</h3>
            <p>
              Documento con la descripción completa del cargo. Se guarda en un
              bucket privado y se abre con enlaces firmados.
            </p>
          </div>

          {profile?.pdf_path && !removePdf && !pdfFile && (
            <div className="file-row">
              <div>
                <div className="table-primary">
                  {profile.pdf_file_name ?? 'Perfil.pdf'}
                </div>
                <div className="table-secondary">
                  {formatBytes(profile.pdf_size_bytes)}
                </div>
              </div>
              <div className="form-actions form-actions--tight">
                <OpenFileButton
                  bucket="job-profiles"
                  path={profile.pdf_path}
                  label="Abrir PDF"
                  onError={setError}
                />
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setRemovePdf(true)}
                >
                  Quitar
                </button>
              </div>
            </div>
          )}

          {removePdf && !pdfFile && (
            <div className="alert alert--info" role="status">
              El PDF actual se quitará al guardar.
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setRemovePdf(false)}
              >
                Deshacer
              </button>
            </div>
          )}

          <label className="field">
            <span>{profile?.pdf_path ? 'Reemplazar PDF' : 'Adjuntar PDF'}</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setPdfFile(file);
                if (file) setRemovePdf(false);
              }}
            />
            <span className="field-hint">
              Solo PDF, máximo 10 MB. {pdfFile ? `Seleccionado: ${pdfFile.name}` : ''}
            </span>
          </label>
        </fieldset>

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading form-section-heading--row">
            <div>
              <h3>Requisitos documentales</h3>
              <p>
                Agrega cada diploma, curso o certificado. Si luego agregas uno
                nuevo, todos los colaboradores con este perfil lo verán como
                pendiente.
              </p>
            </div>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setRequirements((current) => [...current, emptyRequirement()])
              }
            >
              Agregar requisito
            </button>
          </div>

          {requirements.length === 0 ? (
            <div className="empty-state empty-state--compact">
              <p>Este perfil todavía no tiene requisitos documentales.</p>
            </div>
          ) : (
            <div className="requirement-editor">
              {requirements.map((requirement, index) => (
                <div className="requirement-editor-row" key={requirement.key}>
                  <span className="requirement-index">{index + 1}</span>
                  <label className="field">
                    <span>Nombre *</span>
                    <input
                      className="input"
                      value={requirement.name}
                      onChange={(event) =>
                        updateRequirement(requirement.key, {
                          name: event.target.value,
                        })
                      }
                      placeholder="Ej. Diploma de medicina"
                      maxLength={180}
                    />
                  </label>
                  <label className="field">
                    <span>Tipo</span>
                    <select
                      className="input select"
                      value={requirement.kind}
                      onChange={(event) =>
                        updateRequirement(requirement.key, {
                          kind: event.target.value as JobRequirementKind,
                        })
                      }
                    >
                      {KIND_OPTIONS.map((kind) => (
                        <option key={kind} value={kind}>
                          {requirementKindLabels[kind]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Vigencia (meses)</span>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={120}
                      value={requirement.validityMonths}
                      onChange={(event) =>
                        updateRequirement(requirement.key, {
                          validityMonths: event.target.value,
                        })
                      }
                      placeholder="Sin vencimiento"
                    />
                  </label>
                  <label className="field requirement-description">
                    <span>Descripción</span>
                    <input
                      className="input"
                      value={requirement.description}
                      onChange={(event) =>
                        updateRequirement(requirement.key, {
                          description: event.target.value,
                        })
                      }
                      placeholder="Opcional"
                      maxLength={600}
                    />
                  </label>
                  <label className="checkbox-field requirement-required">
                    <input
                      type="checkbox"
                      checked={requirement.is_required}
                      onChange={(event) =>
                        updateRequirement(requirement.key, {
                          is_required: event.target.checked,
                        })
                      }
                    />
                    <span>Obligatorio</span>
                  </label>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() =>
                      setRequirements((current) =>
                        current.filter(
                          (item) => item.key !== requirement.key,
                        ),
                      )
                    }
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          )}
        </fieldset>

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={busy}
          >
            {uploadingPdf
              ? 'Subiendo PDF…'
              : profile
                ? 'Guardar cambios'
                : 'Crear perfil'}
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
