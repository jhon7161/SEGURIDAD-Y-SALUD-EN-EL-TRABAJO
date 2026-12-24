import { Navigate } from 'react-router-dom';

/**
 * La lista operativa de tallas vive ahora en EPP. Se conserva la ruta anterior
 * como redirección para no romper enlaces guardados.
 */
export function TenantSizesPage() {
  return <Navigate to="/app/sst/operacion/epp?tab=sizes" replace />;
}
