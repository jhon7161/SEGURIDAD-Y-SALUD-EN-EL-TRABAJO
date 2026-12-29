import { useEffect, useRef, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateDownloadUrlMutation,
  useCreateUploadUrlMutation,
  useUpdateMyEmployeePhotoMutation,
} from '../api/tenantApi';
import { uploadFileToSignedUrl } from './files';

const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface EmployeeProfilePhotoProps {
  photoPath: string | null;
  employeeName: string;
  canEdit: boolean;
  onError: (message: string) => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const value = parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
  return value || '👤';
}

export function EmployeeProfilePhoto({
  photoPath,
  employeeName,
  canEdit,
  onError,
}: EmployeeProfilePhotoProps) {
  const [createDownloadUrl] = useCreateDownloadUrlMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [updatePhoto, { isLoading: saving }] =
    useUpdateMyEmployeePhotoMutation();
  const [loaded, setLoaded] = useState<{
    path: string;
    url: string | null;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const signedUrl =
    photoPath && loaded?.path === photoPath ? loaded.url : null;

  useEffect(() => {
    let active = true;
    if (!photoPath) return;

    void createDownloadUrl({
      bucket: 'employee-documents',
      path: photoPath,
      expires_in: 3600,
    })
      .unwrap()
      .then((result) => {
        if (active) {
          setLoaded({ path: photoPath, url: result.signed_url });
        }
      })
      .catch(() => {
        if (active) setLoaded({ path: photoPath, url: null });
      });

    return () => {
      active = false;
    };
  }, [createDownloadUrl, photoPath]);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number])) {
      onError('La foto debe ser PNG, JPG o WebP.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      onError('La foto no puede superar 5 MB.');
      return;
    }

    setUploading(true);
    try {
      const upload = await createUploadUrl({
        purpose: 'employee_photo',
        file_name: file.name,
        mime_type: file.type as (typeof PHOTO_TYPES)[number],
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, file);
      await updatePhoto({
        storage_path: upload.path,
        file_name: file.name,
      }).unwrap();
    } catch (error) {
      onError(queryErrorMessage(error, 'No se pudo subir la foto del perfil.'));
    } finally {
      setUploading(false);
    }
  }

  const busy = uploading || saving;

  return (
    <div className="profile-photo-block">
      <div
        className="profile-photo-frame"
        role={signedUrl ? undefined : 'img'}
        aria-label={signedUrl ? undefined : 'Sin foto de perfil'}
      >
        {signedUrl ? (
          <img
            src={signedUrl}
            alt={`Foto de ${employeeName}`}
            onError={() => setLoaded(null)}
          />
        ) : (
          <span aria-hidden="true">{initials(employeeName)}</span>
        )}
      </div>

      {canEdit && (
        <>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {busy
              ? 'Subiendo…'
              : photoPath
                ? 'Cambiar foto'
                : 'Subir foto'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Seleccionar foto de perfil"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => void handleFile(event)}
          />
          <span className="profile-photo-hint">PNG, JPG o WebP · máx. 5 MB</span>
        </>
      )}
    </div>
  );
}
