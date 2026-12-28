import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { SstHealthyEnvironmentPage } from './sst/SstHealthyEnvironmentPage';
import { TenantEmoPage } from './TenantEmoPage';
import { TenantProfesiogramPage } from './TenantProfesiogramPage';
import { TenantRelocationsPage } from './TenantRelocationsPage';
import { TenantSociodemographicPage } from './TenantSociodemographicPage';
import { TenantSvePage } from './TenantSvePage';

type SaludTab =
  | 'psicosocial'
  | 'emo'
  | 'reubicaciones'
  | 'profesiograma'
  | 'sve'
  | 'sociodemografico'
  | 'entorno';

const ALL_TABS: Array<
  ModuleTabItem<SaludTab> & { requires: 'sst' | 'medical' }
> = [
  { id: 'emo', label: 'EMO y exámenes', requires: 'sst' },
  { id: 'reubicaciones', label: 'Reubicaciones', requires: 'medical' },
  { id: 'profesiograma', label: 'Profesiograma', requires: 'sst' },
  { id: 'sve', label: 'Vigilancia SVE', requires: 'medical' },
  {
    id: 'sociodemografico',
    label: 'Perfil sociodemográfico',
    requires: 'medical',
  },
  { id: 'psicosocial', label: 'Batería psicosocial', requires: 'medical' },
  { id: 'entorno', label: 'Entorno saludable', requires: 'sst' },
];

/**
 * Módulo único de salud ocupacional: EMO/exámenes, reubicaciones,
 * profesiograma, vigilancia epidemiológica, perfil sociodemográfico y
 * entorno saludable en una sola ruta (/app/sst/salud).
 */
export function SaludOcupacionalPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canReadSst = permissions.includes('sst.read');
  const canReadMedical = permissions.includes('sst.medical.read');
  const visibleTabs = ALL_TABS.filter((tab) =>
    tab.requires === 'medical' ? canReadMedical : canReadSst,
  );
  const fallback: SaludTab = visibleTabs[0]?.id ?? 'emo';
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab] = useModuleTab<SaludTab>(visibleTabs, fallback, 'seccion');

  function handleTabChange(id: SaludTab) {
    const next = new URLSearchParams(searchParams);
    next.delete('tab');
    next.delete('program');
    next.delete('vista');
    next.delete('seguimiento');
    next.delete('revisionEmo');
    if (id === 'psicosocial') next.set('program', 'psicosocial');
    next.set('seccion', id === 'psicosocial' ? 'sve' : id);
    setSearchParams(next, { replace: true });
  }

  return (
    <ModuleTabsShell className="module-page salud-ocupacional-page">
      <ModuleTabs
        label="Secciones de salud ocupacional"
        items={visibleTabs}
        active={
          tab === 'sve' && searchParams.get('program') === 'psicosocial'
            ? 'psicosocial'
            : tab
        }
        onChange={handleTabChange}
      />
      {tab === 'emo' && canReadSst && <TenantEmoPage />}
      {tab === 'reubicaciones' && canReadMedical && <TenantRelocationsPage />}
      {tab === 'profesiograma' && canReadSst && <TenantProfesiogramPage />}
      {(tab === 'sve' || tab === 'psicosocial') && canReadMedical && (
        <TenantSvePage />
      )}
      {tab === 'sociodemografico' && canReadMedical && (
        <TenantSociodemographicPage />
      )}
      {tab === 'entorno' && canReadSst && <SstHealthyEnvironmentPage />}
    </ModuleTabsShell>
  );
}
