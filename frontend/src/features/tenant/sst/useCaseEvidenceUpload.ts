import { useCallback } from 'react';
import { useCreateUploadUrlMutation } from '../../api/tenantApi';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function useCaseEvidenceUpload() {
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const uploadCaseEvidence = useCallback(
    async (file: File): Promise<string> => {
      if (!ALLOWED_TYPES.has(file.type)) {
        throw new Error('Adjunta una foto (PNG, JPG o WEBP) o un PDF.');
      }
      if (file.size > 10_485_760) {
        throw new Error('El adjunto no puede superar 10 MB.');
      }
      const signed = await createUploadUrl({
        purpose: 'case_evidence',
        file_name: file.name,
        mime_type: file.type as
          | 'application/pdf'
          | 'image/png'
          | 'image/jpeg'
          | 'image/webp',
        size_bytes: file.size,
      }).unwrap();
      const response = await fetch(signed.signed_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      if (!response.ok) {
        throw new Error('No se pudo subir el adjunto al almacenamiento.');
      }
      return signed.path;
    },
    [createUploadUrl],
  );

  return { uploadCaseEvidence };
}
