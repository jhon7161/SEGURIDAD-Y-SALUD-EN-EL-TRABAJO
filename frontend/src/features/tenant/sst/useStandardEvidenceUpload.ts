import { useCallback } from 'react';
import { useCreateUploadUrlMutation } from '../../api/tenantApi';

export function useStandardEvidenceUpload() {
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const uploadPdf = useCallback(
    async (file: File): Promise<string> => {
      if (file.type !== 'application/pdf') {
        throw new Error('La evidencia debe ser un archivo PDF.');
      }
      const signed = await createUploadUrl({
        purpose: 'standard_evidence',
        file_name: file.name,
        mime_type: 'application/pdf',
        size_bytes: file.size,
      }).unwrap();
      const response = await fetch(signed.signed_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': 'application/pdf' },
      });
      if (!response.ok) {
        throw new Error('No se pudo subir el PDF al almacenamiento.');
      }
      return signed.path;
    },
    [createUploadUrl],
  );

  return { uploadPdf };
}
