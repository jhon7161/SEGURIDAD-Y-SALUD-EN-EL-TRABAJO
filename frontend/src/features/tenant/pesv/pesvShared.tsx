import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';

export function PesvLoading({ label }: { label: string }) {
  return (
    <div className="compliance-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function PesvQueryError({
  error,
  title,
  onRetry,
}: {
  error: unknown;
  title: string;
  onRetry: () => void;
}) {
  return (
    <Alert tone="error" title={title}>
      <p>
        {queryErrorMessage(
          error,
          'Verifica la conexión con la API e intenta de nuevo.',
        )}
      </p>
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={onRetry}
      >
        Reintentar
      </button>
    </Alert>
  );
}

export function PesvReadOnlyNote({
  canManage,
  resource,
}: {
  canManage: boolean;
  resource: string;
}) {
  if (canManage) return null;
  return (
    <Alert tone="info" title="Solo lectura">
      Puedes consultar {resource}, pero para crear o modificar registros
      necesitas el permiso <code>pesv.manage</code> o <code>sst.manage</code>.
    </Alert>
  );
}

export function PesvEmpty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty-state empty-state--compact">
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
