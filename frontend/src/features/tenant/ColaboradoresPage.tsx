import { useAppSelector } from '../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { TenantEmployeesPage } from './TenantEmployeesPage';
import { TenantStabilityPage } from './TenantStabilityPage';
import { TenantTeamHistoryPage } from './TenantTeamHistoryPage';

type ColaboradoresTab = 'directorio' | 'historial' | 'estabilidad';

/**
 * Módulo único de personas y equipo:
 * - Directorio de colaboradores (con el perfil del colaborador como
 *   subvista interna vía ?colaborador=:id).
 * - Historial mensual del equipo.
 * - Estabilidad laboral reforzada.
 *
 * Ruta canónica /app/colaboradores con pestañas internas.
 */
export function ColaboradoresPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canReviewRequests =
    Boolean(context?.can_review_requests) ||
    (context?.permissions.includes('employee_request.review') ?? false);

  const tabs: Array<ModuleTabItem<ColaboradoresTab>> = [
    { id: 'directorio', label: 'Directorio' },
    ...(canReviewRequests
      ? [{ id: 'historial' as const, label: 'Historial del equipo' }]
      : []),
    { id: 'estabilidad', label: 'Estabilidad laboral' },
  ];
  const [tab, setTab] = useModuleTab<ColaboradoresTab>(
    tabs,
    'directorio',
    'seccion',
  );

  return (
    <ModuleTabsShell className="module-page colaboradores-page">
      <ModuleTabs
        label="Secciones de colaboradores"
        items={tabs}
        active={tab}
        onChange={setTab}
      />
      {tab === 'directorio' && <TenantEmployeesPage />}
      {tab === 'historial' && canReviewRequests && <TenantTeamHistoryPage />}
      {tab === 'estabilidad' && <TenantStabilityPage />}
    </ModuleTabsShell>
  );
}
