import { AnnualReviews } from './AnnualReviews';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  type ModuleTabItem,
} from '../../../components/ModuleTabs';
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

type SstHubNavTab = Exclude<SstHubTab, 'estandares'>;

const BASE_TABS: Array<ModuleTabItem<SstHubNavTab>> = [
  { id: 'ciclo', label: 'Ciclo anual', hint: 'Diseño, avance y cierre' },
  { id: 'diseno', label: 'Diseño SG-SST', hint: 'Asistente del año' },
  {
    id: 'revision',
    label: 'Normas y prevención',
    hint: 'Cambios, amenazas y eficacia',
  },
  { id: 'mapa', label: 'Mapa PHVA', hint: 'Estándares y componentes' },
  { id: 'mediciones', label: 'Mediciones', hint: 'Indicadores 3.3' },
  { id: 'auditoria', label: 'Auditoría', hint: 'Panel Ministerio' },
  {
    id: 'condicionales',
    label: 'Condicionales',
    hint: 'Requisitos especiales',
  },
];

const VALID_TABS = new Set<string>([
  ...BASE_TABS.map((tab) => tab.id),
  'estandares',
]);

/**
 * Módulo único del SG-SST:
 * - Ciclo anual y diseño guiado del año.
 * - Espacio de estándares: Mapa PHVA + botonera persistente + estándar
 *   incrustado (también sirve ?seccion=estandares&estandar=:código).
 * - Mediciones e indicadores (3.3).
 * - Auditoría del Ministerio.
 * - Requisitos condicionales.
 *
 * Ruta canónica /app/sst con pestañas internas. El antiguo Consolidado
 * (?seccion=dashboard) redirige al Ciclo anual o al componente solicitado.
 */
export function SstHubPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = context?.permissions ?? [];
  const canReadSst = permissions.includes('sst.read');

  const raw = searchParams.get('seccion');
  const yearParam = searchParams.get('year');
  const tab: SstHubTab =
    raw && VALID_TABS.has(raw) ? (raw as SstHubTab) : 'ciclo';
  const navTab: SstHubNavTab = tab === 'estandares' ? 'mapa' : tab;

  function setTab(id: SstHubNavTab) {
    const next = new URLSearchParams();
    if (yearParam) next.set('year', yearParam);
    next.set('seccion', id);
    setSearchParams(next, { replace: true });
  }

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
      <ModuleTabs
        label="Secciones SG-SST"
        items={BASE_TABS}
        active={navTab}
        onChange={setTab}
      />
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
