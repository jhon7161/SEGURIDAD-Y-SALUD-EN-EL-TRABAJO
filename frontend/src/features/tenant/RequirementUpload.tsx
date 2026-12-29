import { useRef, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateUploadUrlMutation,
  useRegisterEmployeeDocumentMutation,
  useRegisterMyDocumentMutation,
  type EmployeeProfileRequirement,
} from '../api/tenantApi';
import { allowedMime, uploadFileToSignedUrl } from './files';

interface RequirementUploadProps {
  requirement: EmployeeProfileRequirement;
  employeeId?: string;
  onUploaded: () => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function RequirementUpload({
  requirement,
  employeeId,
  onUploaded,
  onError,
  disabled = false,
}: RequirementUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [registerMyDocument] = useRegisterMyDocumentMutation();
  const [registerEmployeeDocument] = useRegisterEmployeeDocumentMutation();
  const [uploading, setUploading] = useState(false);
  const [issuedAt, setIssuedAt] = useState(requirement.issued_at ?? '');

  async function handleFile(file: File) {
    onError('');
    if (requirement.validity_months !== null && !issuedAt) {
      onError(
        `Indica la fecha del documento para calcular la vigencia de "${requirement.name}".`,
      );
      return;
    }
    const mime = allowedMime(file);
    if (!mime) {
      onError('Solo se permiten archivos PDF, PNG, JPG o WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError('El archivo supera el límite de 10 MB.');
      return;
    }

    setUploading(true);
    try {
      const upload = await createUploadUrl({
        purpose: 'requirement',
        requirement_id: requirement.id,
        employee_id: employeeId,
        file_name: file.name,
        mime_type: mime,
        size_bytes: file.size,
      }).unwrap();

      await uploadFileToSignedUrl(upload, file);

      const body = {
        requirement_id: requirement.id,
        file_name: file.name,
        storage_path: upload.path,
        mime_type: mime,
        size_bytes: file.size,
        issued_at: issuedAt || null,
      };

      if (employeeId) {
        await registerEmployeeDocument({ id: employeeId, body }).unwrap();
      } else {
        await registerMyDocument(body).unwrap();
      }

      onUploaded();
    } catch (error) {
      onError(queryErrorMessage(error));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const today = TODAY_ISO;

  return (
    <div className="requirement-upload">
      <label className="field field--compact">
        <span>
          Fecha del documento
          {requirement.validity_months !== null ? ' *' : ''}
        </span>
        <input
          className="input"
          type="date"
          aria-label={`Fecha del documento: ${requirement.name}`}
          value={issuedAt}
          max={today}
          onChange={(event) => setIssuedAt(event.target.value)}
          disabled={disabled || uploading}
        />
      </label>
      {requirement.validity_months !== null && (
        <span className="field-hint">
          Vigencia del perfil: {requirement.validity_months} meses desde la
          fecha del documento.
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        aria-label={`Cargar documento: ${requirement.name}`}
        className="sr-only"
        disabled={disabled || uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
      >
        {uploading
          ? 'Subiendo…'
          : requirement.document_id
            ? 'Reemplazar'
            : 'Cargar documento'}
      </button>
    </div>
  );
}
