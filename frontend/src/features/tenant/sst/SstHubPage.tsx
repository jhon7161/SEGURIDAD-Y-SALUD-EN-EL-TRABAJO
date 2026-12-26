import { AnnualReviews } from './AnnualReviews';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { ModuleTabsShell } from '../../../components/ModuleTabs';
import { TenantSstAuditPage } from '../TenantSstAuditPage';
import { SstConditionalRequirementsPage } from './SstConditionalRequirementsPage';
import { SstCyclePage } from './SstCyclePage';
import { SstDesignPage } from './SstDesignPage';
import { SstStandardsWorkspacePage } from './SstStandardsWorkspacePage';
import { isSstComponentId } from './sstComponentProgress';
import { TenantSstMeasurementsPage } from './TenantSstMeasurementsPage';

type SstHubTab =
  | 'ciclo'
  | 'revision'
  | 'diseno'
  | 'mapa'
  | 'mediciones'
  | 'auditoria'
  | 'condicionales'
  | 'estandares';

const VALID_TABS = new Set<string>([
  'ciclo',
  'revision',
  'diseno',
  'mapa',
  'mediciones',
  'auditoria',
  'condicionales',
  'estandares',
]);

export function SstHubPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const permissions = context?.permissions ?? [];
  const canReadSst = permissions.includes('sst.read');

  const raw = searchParams.get('seccion');
  const yearParam = searchParams.get('year');
  const tab: SstHubTab =
    raw && VALID_TABS.has(raw) ? (raw as SstHubTab) : 'ciclo';
  if (!canReadSst) {
    if (permissions.includes('employee.read')) {
      return <Navigate to="/app/colaboradores" replace />;
    }
    if (context?.employee_id) {
      return (
        <Navigate to="/app/comites?seccion=convivencia&vista=gestion" replace />
      );
    }
    return <Navigate to="/app/sst/direccion?seccion=politica" replace />;
  }

  if (raw === 'dashboard') {
    const rawComponent = searchParams.get('componente');
    const componentId = isSstComponentId(rawComponent) ? rawComponent : null;
    const next = new URLSearchParams();
    next.set('seccion', componentId ? 'mapa' : 'ciclo');
    if (yearParam) next.set('year', yearParam);
    if (componentId) next.set('componente', componentId);
    return <Navigate to={`/app/sst?${next.toString()}`} replace />;
  }

  return (
    <ModuleTabsShell className="module-page sst-hub-page">
      {tab === 'revision' && <AnnualReviews />}
      {tab === 'ciclo' && <SstCyclePage />}
      {tab === 'diseno' && <SstDesignPage />}
      {(tab === 'mapa' || tab === 'estandares') && (
        <SstStandardsWorkspacePage />
      )}
      {tab === 'mediciones' && <TenantSstMeasurementsPage />}
      {tab === 'auditoria' && <TenantSstAuditPage />}
      {tab === 'condicionales' && <SstConditionalRequirementsPage />}
    </ModuleTabsShell>
  );
}
