import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { AccessDenied } from '../../components/AccessDenied';
import {
  ModuleTabs,
  ModuleTabsShell,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { ComplianceBoardPage } from './ComplianceBoardPage';
import { ComplianceCalendarPage } from './ComplianceCalendarPage';
import { ComplianceClosurePage } from './ComplianceClosurePage';
import { ComplianceInstanceDetailPage } from './ComplianceInstanceDetailPage';

type CumplimientoTab = 'tablero' | 'calendario' | 'cierre';

const TABS: Array<ModuleTabItem<CumplimientoTab>> = [
  { id: 'tablero', label: 'Tablero' },
  { id: 'calendario', label: 'Calendario' },
  { id: 'cierre', label: 'Cierre anual' },
];

/**
 * Módulo único de cumplimiento anual:
 * - Tablero (radar de obligaciones y avance por área).
 * - Calendario de obligaciones.
 * - Cierre anual.
 * - Detalle de una obligación como subvista interna vía ?obligacion=:id.
 *
 * Ruta canónica /app/cumplimiento con pestañas internas.
 */
export function CumplimientoPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const canReadCompliance =
    context?.permissions.includes('compliance.read') ?? false;
  const raw = searchParams.get('seccion');
  const tab: CumplimientoTab = TABS.some((item) => item.id === raw)
    ? (raw as CumplimientoTab)
    : 'tablero';
  const obligacionId = searchParams.get('obligacion');

  function setTab(id: CumplimientoTab) {
    const next = new URLSearchParams(searchParams);
    next.set('seccion', id);
    next.delete('obligacion');
    setSearchParams(next, { replace: true });
  }

  if (!canReadCompliance && !obligacionId) {
    return <AccessDenied permission="compliance.read" />;
  }

  return (
    <ModuleTabsShell className="module-page cumplimiento-page">
      {canReadCompliance && (
        <ModuleTabs
          label="Secciones de cumplimiento anual"
          items={TABS}
          active={tab}
          onChange={setTab}
        />
      )}
      {obligacionId ? (
        <ComplianceInstanceDetailPage instanceId={obligacionId} />
      ) : (
        <>
          {tab === 'tablero' && <ComplianceBoardPage hideNav />}
          {tab === 'calendario' && <ComplianceCalendarPage hideNav />}
          {tab === 'cierre' && <ComplianceClosurePage hideNav />}
        </>
      )}
    </ModuleTabsShell>
  );
}
