import { Navigate, useLocation } from 'react-router-dom';

/**
 * La bandeja de casos vive ahora dentro de Comunicación y casos.
 * Se conserva la ruta como alias para no romper enlaces antiguos.
 */
export function TenantSstCasesPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('vista', 'casos');
  return (
    <Navigate
      to={`/app/sst/comunicacion?${params.toString()}`}
      replace
    />
  );
}
