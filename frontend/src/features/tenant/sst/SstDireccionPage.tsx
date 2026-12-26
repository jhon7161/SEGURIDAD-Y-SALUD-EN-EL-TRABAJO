import { useAppSelector } from '../../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
  type ModuleTabItem,
} from '../../../components/ModuleTabs';
import { TenantEconomicActivityPage } from '../TenantEconomicActivityPage';
import { TenantPolicyPage } from '../TenantPolicyPage';
import { TenantSstAccountabilityPage } from './TenantSstAccountabilityPage';

type SstDireccionTab =
  | 'politica'
  | 'actividad-economica'
  | 'rendicion';

const ALL_TABS: Array<
  ModuleTabItem<SstDireccionTab> & { requiresSst?: boolean }
> = [
  { id: 'politica', label: 'Política del SG-SST' },
  {
    id: 'actividad-economica',
    label: 'Actividad económica',
    requiresSst: true,
  },
  {
    id: 'rendicion',
    label: 'Rendición de cuentas',
    requiresSst: true,
  },
];

/**
 * Módulo único de dirección del SG-SST: política, actividad económica y
 * rendición de cuentas en /app/sst/direccion. La rendición carga en línea el
 * componente del estándar 2.6.1 sin salir de Dirección.
 */
export function SstDireccionPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canReadSst = context?.permissions.includes('sst.read') ?? false;
  const tabs = ALL_TABS.filter((tab) => !tab.requiresSst || canReadSst);
  const [tab, setTab] = useModuleTab<SstDireccionTab>(
    tabs,
    'politica',
    'seccion',
  );

  return (
    <ModuleTabsShell className="module-page sst-direccion-page">
      <ModuleTabs
        label="Secciones de dirección SG-SST"
        items={tabs}
        active={tab}
        onChange={setTab}
      />
      {tab === 'politica' && <TenantPolicyPage />}
      {tab === 'actividad-economica' && canReadSst && (
        <TenantEconomicActivityPage />
      )}
      {tab === 'rendicion' && canReadSst && (
        <TenantSstAccountabilityPage />
      )}
    </ModuleTabsShell>
  );
}
