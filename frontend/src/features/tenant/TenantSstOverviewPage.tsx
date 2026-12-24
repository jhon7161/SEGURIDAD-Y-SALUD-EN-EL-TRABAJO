import { Navigate } from 'react-router-dom';

export function TenantSstOverviewPage() {
  return <Navigate to="/app/sst?seccion=mapa" replace />;
}
