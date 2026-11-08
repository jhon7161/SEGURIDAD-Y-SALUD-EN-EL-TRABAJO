import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { TenantSstOverviewPage } from '../TenantSstOverviewPage';

export function TenantSstLandingPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canReadSst = permissions.includes('sst.read');
  const canReadEmployees = permissions.includes('employee.read');
  const hasEmployee = Boolean(context?.employee_id);

  if (canReadSst) {
    return <TenantSstOverviewPage />;
  }
  if (canReadEmployees) {
    return <Navigate to="/app/sst/salud/sociodemografico" replace />;
  }
  if (hasEmployee) {
    return <Navigate to="/app/sst/personas/comites" replace />;
  }
  return <Navigate to="/app/sst/direccion/politica" replace />;
}
