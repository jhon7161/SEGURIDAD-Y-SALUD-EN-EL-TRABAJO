import { Brand } from './Brand';

export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <Brand />
      <span className="spinner" aria-hidden="true" />
      <p>Cargando tu sesión…</p>
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>Cargando página…</p>
    </div>
  );
}
