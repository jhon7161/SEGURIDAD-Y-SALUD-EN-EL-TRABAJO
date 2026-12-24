import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import {
  ModuleTabs,
  ModuleTabsShell,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { TenantPosition360Page } from '../th/TenantPosition360Page';
import { TenantStructurePage } from '../th/TenantStructurePage';
import { TenantJobProfilesPage } from './TenantJobProfilesPage';
import { TenantSitesPage } from './TenantSitesPage';

type EstructuraTab = 'estructura' | 'sedes' | 'perfiles';

const ALL_TABS: Array<ModuleTabItem<EstructuraTab> & { permission: string }> = [
  {
    id: 'estructura',
    label: 'Estructura y cargos',
    hint: 'Áreas, cargos y planta',
    permission: 'area.read',
  },
  {
    id: 'sedes',
    label: 'Sedes y áreas',
    hint: 'Ubicaciones y áreas operativas',
    permission: 'site.read',
  },
  {
    id: 'perfiles',
    label: 'Perfiles de cargo',
    hint: 'Requisitos y competencias',
    permission: 'job_profile.read',
  },
];

/**
 * Módulo único de organización:
 * - Estructura y cargos (con la ficha integral del cargo como subvista
 *   interna vía ?cargo=:id).
 * - Sedes y áreas.
 * - Perfiles de cargo.
 *
 * Ruta canónica /app/estructura con pestañas internas.
 */
export function EstructuraPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = context?.permissions ?? [];
  const tabs = ALL_TABS.filter((tab) =>
    permissions.includes(tab.permission),
  );
  const fallback: EstructuraTab = tabs[0]?.id ?? 'estructura';
  const raw = searchParams.get('seccion');
  const tab: EstructuraTab = tabs.some((item) => item.id === raw)
    ? (raw as EstructuraTab)
    : fallback;
  const cargoId = tab === 'estructura' ? searchParams.get('cargo') : null;

  function setTab(id: EstructuraTab) {
    const next = new URLSearchParams(searchParams);
    next.set('seccion', id);
    next.delete('cargo');
    setSearchParams(next, { replace: true });
  }

  return (
    <ModuleTabsShell className="module-page estructura-page">
      <ModuleTabs
        label="Secciones de organización"
        items={tabs}
        active={tab}
        onChange={setTab}
      />
      {tab === 'estructura' &&
        (cargoId ? (
          <TenantPosition360Page positionId={cargoId} />
        ) : (
          <TenantStructurePage />
        ))}
      {tab === 'sedes' && permissions.includes('site.read') && (
        <TenantSitesPage />
      )}
      {tab === 'perfiles' && permissions.includes('job_profile.read') && (
        <TenantJobProfilesPage />
      )}
    </ModuleTabsShell>
  );
}
