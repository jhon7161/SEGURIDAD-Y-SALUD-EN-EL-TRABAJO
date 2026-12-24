import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { MyAffiliationsPanel } from './MyAffiliationsPanel';
import { TenantAffiliationsPage } from './TenantAffiliationsPage';

type AfiliacionesTab = 'gestion' | 'mias';

/**
 * Módulo único de afiliaciones y desafiliaciones de seguridad social:
 * - Gestión (TH): matriz por colaborador, ARL empresa/trabajador y
 *   desafiliaciones.
 * - Mis afiliaciones: consulta de solo lectura para el colaborador.
 *
 * Ruta canónica /app/afiliaciones con pestañas internas.
 */
export function AfiliacionesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = context?.permissions ?? [];
  const canManage =
    permissions.includes('employee.read') && !context?.read_only;
  const hasEmployee = Boolean(context?.employee_id);
  const arlAction = canManage && searchParams.get('action') === 'arl';

  const tabs: Array<ModuleTabItem<AfiliacionesTab>> = [
    ...(canManage
      ? [{ id: 'gestion' as const, label: 'Gestión de afiliaciones' }]
      : []),
    ...(hasEmployee
      ? [{ id: 'mias' as const, label: 'Mis afiliaciones' }]
      : []),
  ];
  const fallback: AfiliacionesTab = !canManage && hasEmployee ? 'mias' : 'gestion';
  const [requestedTab] = useModuleTab<AfiliacionesTab>(
    tabs.length > 0 ? tabs : [{ id: fallback, label: '' }],
    fallback,
    'seccion',
  );
  const tab: AfiliacionesTab = arlAction
    ? 'gestion'
    : tabs.some((item) => item.id === requestedTab)
      ? requestedTab
      : fallback;

  function handleTabChange(id: AfiliacionesTab) {
    const next = new URLSearchParams(searchParams);
    next.delete('action');
    next.set('seccion', id);
    setSearchParams(next, { replace: true });
  }

  return (
    <ModuleTabsShell className="module-page afiliaciones-page">
      <ModuleTabs
        label="Secciones de afiliaciones"
        items={tabs}
        active={tab}
        onChange={handleTabChange}
      />
      {tab === 'gestion' && canManage && <TenantAffiliationsPage />}
      {tab === 'mias' && hasEmployee && <MyAffiliationsPanel />}
    </ModuleTabsShell>
  );
}
