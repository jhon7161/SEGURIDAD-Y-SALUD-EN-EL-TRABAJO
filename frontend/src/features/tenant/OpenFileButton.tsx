import { useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateDownloadUrlMutation,
  type StorageBucket,
} from '../api/tenantApi';

interface OpenFileButtonProps {
  bucket: StorageBucket;
  path: string;
  label?: string;
  className?: string;
  onError?: (message: string) => void;
}

export function OpenFileButton({
  bucket,
  path,
  label = 'Abrir',
  className = 'button button--ghost button--small',
  onError,
}: OpenFileButtonProps) {
  const [createDownloadUrl, { isLoading }] = useCreateDownloadUrlMutation();
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleClick() {
    setLocalError(null);
    // Abrir la pestaña dentro del evento del usuario evita que el navegador
    // bloquee la ventana mientras se solicita la URL firmada.
    const popup = window.open('about:blank', '_blank');
    try {
      const result = await createDownloadUrl({ bucket, path }).unwrap();
      if (popup) {
        popup.opener = null;
        popup.location.replace(result.signed_url);
      } else {
        window.open(result.signed_url, '_blank', 'noopener,noreferrer');
      }
    } catch (error) {
      popup?.close();
      const message = queryErrorMessage(error);
      setLocalError(message);
      onError?.(message);
    }
  }

  return (
    <span className="file-link">
      <button
        type="button"
        className={className}
        onClick={handleClick}
        disabled={isLoading}
      >
        {isLoading ? 'Generando…' : label}
      </button>
      {localError && !onError && (
        <span className="field-error" role="alert">
          {localError}
        </span>
      )}
    </span>
  );
}
