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

  async function handleFile(file: File) {
    onError('');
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

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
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
    </>
  );
}
