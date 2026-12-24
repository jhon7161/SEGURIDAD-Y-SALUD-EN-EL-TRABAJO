import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
} from '../../components/ModuleTabs';
import { TenantRecruitmentInterviewsPage } from './TenantRecruitmentInterviewsPage';
import { TenantRecruitmentMetricsPage } from './TenantRecruitmentMetricsPage';
import { TenantRecruitmentPage } from './TenantRecruitmentPage';

const TABS = [
  { id: 'vacantes', label: 'Requisiciones y vacantes' },
  { id: 'entrevistas', label: 'Entrevistas' },
  { id: 'metricas', label: 'Métricas de selección' },
] as const;

type ReclutamientoTab = (typeof TABS)[number]['id'];

/** Módulo único de reclutamiento y selección en /app/reclutamiento. */
export function ReclutamientoPage() {
  const [tab, setTab] = useModuleTab<ReclutamientoTab>(
    TABS,
    'vacantes',
    'seccion',
  );
  return (
    <ModuleTabsShell className="module-page reclutamiento-page">
      <ModuleTabs
        label="Secciones de reclutamiento"
        items={TABS}
        active={tab}
        onChange={setTab}
      />
      {tab === 'vacantes' && <TenantRecruitmentPage />}
      {tab === 'entrevistas' && <TenantRecruitmentInterviewsPage />}
      {tab === 'metricas' && <TenantRecruitmentMetricsPage />}
    </ModuleTabsShell>
  );
}
