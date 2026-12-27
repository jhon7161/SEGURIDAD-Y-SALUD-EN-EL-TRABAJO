import { CommitteeIndicators } from './sst/CommitteeIndicators';
import { readYear } from './sst/prevention';
import { useSearchParams } from 'react-router-dom';
import {
  ModuleTabs,
  ModuleTabsShell,
} from '../../components/ModuleTabs';
import { ConvivenciaPage } from './convivencia/ConvivenciaPage';
import { TenantCommitteesPage } from './TenantCommitteesPage';

const MAIN_TABS = [
  { id: 'copasst', label: 'COPASST', hint: 'Seguridad y Salud en el Trabajo' },
  {
    id: 'convivencia',
    label: 'Convivencia laboral',
    hint: 'Comité de Convivencia Laboral',
  },
] as const;

const CONVIVENCIA_TABS = [
  { id: 'comite', label: 'Comité y elecciones' },
  { id: 'gestion', label: 'Reuniones, actas, casos y canal' },
] as const;

const COPASST_TABS = [
  { id: 'comite', label: 'Comité y elecciones' },
  {
    id: 'gestion',
    label: 'Reuniones, actas, capacitación e inspecciones',
  },
] as const;

type MainTab = (typeof MAIN_TABS)[number]['id'];
type SectionTab = (typeof CONVIVENCIA_TABS)[number]['id'];

/**
 * Módulo único de comités y convivencia laboral:
 * - COPASST (conformación, elecciones y actividades)
 * - Comité de Convivencia Laboral (conformación, elecciones, reuniones,
 *   actas, casos confidenciales y canal de acoso sexual)
 *
 * Una sola ruta (/app/comites) y un solo componente contenedor. Las secciones
 * se manejan con pestañas internas y parámetros de la misma ruta.
 */
export function ComitesConvivenciaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawSection = searchParams.get('seccion');
  const rawView = searchParams.get('vista');
  const section: MainTab = MAIN_TABS.some((item) => item.id === rawSection)
    ? (rawSection as MainTab)
    : 'copasst';
  const convivenciaView: SectionTab = CONVIVENCIA_TABS.some(
    (item) => item.id === rawView,
  )
    ? (rawView as SectionTab)
    : 'gestion';
  const copasstView: SectionTab =
    rawView === 'comite' || rawView === 'conformacion' ? 'comite' : 'gestion';
  const focusChannel = searchParams.get('canal') === '1';
  const effectiveSection: MainTab = focusChannel ? 'convivencia' : section;
  const effectiveConvivenciaView: SectionTab = focusChannel
    ? 'gestion'
    : convivenciaView;

  function changeParams(update: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams);
    update(next);
    setSearchParams(next, { replace: true });
  }

  function handleSectionChange(id: MainTab) {
    changeParams((next) => {
      next.delete('canal');
      next.set('seccion', id);
    });
  }

  function handleCopasstViewChange(id: SectionTab) {
    changeParams((next) => {
      next.delete('canal');
      next.set('vista', id);
    });
  }

  function handleConvivenciaViewChange(id: SectionTab) {
    changeParams((next) => {
      next.delete('canal');
      next.set('vista', id);
    });
  }

  return (
    <ModuleTabsShell className="module-page comites-page">
      <ModuleTabs
        label="Comités y convivencia"
        items={MAIN_TABS}
        active={effectiveSection}
        onChange={handleSectionChange}
      />

      {!focusChannel && (effectiveSection === 'copasst' ? copasstView : effectiveConvivenciaView) === 'gestion' && (
        <CommitteeIndicators key={effectiveSection + searchParams.get('year')} kind={effectiveSection} year={readYear(searchParams.toString())} />
      )}
      {effectiveSection === 'copasst' && (
        <>
          <ModuleTabs
            label="Secciones del COPASST"
            items={COPASST_TABS}
            active={copasstView}
            onChange={handleCopasstViewChange}
            param="vista"
          />
          <TenantCommitteesPage
            key={`copasst-${copasstView}`}
            fixedType="copasst"
          />
        </>
      )}

      {effectiveSection === 'convivencia' && (
        <>
          <ModuleTabs
            label="Secciones de convivencia laboral"
            items={CONVIVENCIA_TABS}
            active={effectiveConvivenciaView}
            onChange={handleConvivenciaViewChange}
            param="vista"
          />
          {effectiveConvivenciaView === 'comite' ? (
            <TenantCommitteesPage fixedType="convivencia" />
          ) : (
            <ConvivenciaPage />
          )}
        </>
      )}
    </ModuleTabsShell>
  );
}
