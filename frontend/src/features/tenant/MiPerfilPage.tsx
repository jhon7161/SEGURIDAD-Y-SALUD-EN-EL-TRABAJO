import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
} from '../../components/ModuleTabs';
import { EmployeeProfileView } from './EmployeeProfileView';
import { TenantMyCoursesPage } from './TenantMyCoursesPage';
import { TenantMyInductionPage } from './TenantMyInductionPage';

const TABS = [
  { id: 'perfil', label: 'Mi perfil' },
  { id: 'induccion', label: 'Mi inducción' },
  { id: 'capacitacion', label: 'Mi capacitación' },
] as const;

type MiPerfilTab = (typeof TABS)[number]['id'];

/**
 * Portal único del colaborador: perfil, inducción y capacitación en una sola
 * ruta (/app/mi-perfil) con pestañas internas.
 */
export function MiPerfilPage() {
  const [tab, setTab] = useModuleTab<MiPerfilTab>(TABS, 'perfil', 'seccion');
  return (
    <ModuleTabsShell className="module-page mi-perfil-page">
      <ModuleTabs
        label="Mi espacio"
        items={TABS}
        active={tab}
        onChange={setTab}
      />
      {tab === 'perfil' && <EmployeeProfileView />}
      {tab === 'induccion' && <TenantMyInductionPage />}
      {tab === 'capacitacion' && <TenantMyCoursesPage />}
    </ModuleTabsShell>
  );
}
