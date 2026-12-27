import { useAppSelector } from '../../app/hooks';
import { EmployeeExposure } from './hygiene/EmployeeExposure';
import type { AreaDraft } from './hygiene/areaData';
import { AnnualReviews } from './sst/AnnualReviews';
import { useState } from 'react';
import {
  OccupationPicker,
  type OccupationalDraft,
} from './sst/OccupationPicker';
import { MasterBoard } from './sst/MasterBoard';
import { PreventionCatalog } from './sst/PreventionCatalog';
import { EventSummary } from './sst/EventCounts';
import { useSearchParams } from 'react-router-dom';
import {
  ModuleTabs,
  ModuleTabsShell,
  useModuleTab,
  type ModuleTabItem,
} from '../../components/ModuleTabs';
import { TenantHygienePage } from './TenantHygienePage';
import { ControlEffectiveness } from './sst/ControlEffectiveness';
import { AreaResults } from './sst/AreaResults';
import { TenantRisksPage } from './TenantRisksPage';
import { TenantSstMatricesPage } from './TenantSstMatricesPage';
import { TenantSstMatrixEditorPage } from './TenantSstMatrixEditorPage';

type RiesgosTab =
  | 'areas'
  | 'exposicion'
  | 'gtc45'
  | 'matrices'
  | 'higiene'
  | 'eventos'
  | 'catalogo'
  | 'residual'
  | 'hazard'
  | 'intervencion'
  | 'seguimiento';

const TABS: Array<ModuleTabItem<RiesgosTab>> = [
  { id: 'catalogo', label: 'Tablero maestro' },
  { id: 'areas', label: 'Áreas y cargos' },
  { id: 'exposicion', label: 'Exposición' },
  { id: 'gtc45', label: 'GTC 45' },
  { id: 'intervencion', label: 'Intervención' },
  { id: 'seguimiento', label: 'Seguimiento' },
  { id: 'eventos', label: 'Siniestralidad' },
  { id: 'matrices', label: 'Matrices flexibles' },
  { id: 'higiene', label: 'Higiene ocupacional' },
];

/**
 * Módulo único de gestión de riesgos: matriz GTC 45, matrices flexibles
 * (con su editor interno) e higiene ocupacional en una sola ruta
 * (/app/sst/riesgos).
 */
export function RiesgosPage() {
  const permissions = useAppSelector((s) => s.auth.context?.permissions);
  const available = TABS.filter(
    (t) =>
      t.id !== 'exposicion' ||
      (permissions?.includes('employee.read') &&
        permissions.includes('sst.read')),
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState<OccupationalDraft | AreaDraft>();
  const [selected] = useModuleTab<RiesgosTab>(available, 'gtc45', 'seccion');
  const legacy = searchParams.get('seccion');
  const tab =
    legacy === 'hazard'
      ? 'catalogo'
      : legacy === 'residual'
        ? 'gtc45'
        : selected;
  const showTable = searchParams.get('vista') !== 'tarjetas';
  function setTable(value: boolean) {
    const next = new URLSearchParams(searchParams);
    next.set('vista', value ? 'matriz' : 'tarjetas');
    setSearchParams(next, { replace: true });
  }
  const matrixId = tab === 'matrices' ? searchParams.get('matriz') : null;
  const showMatrixEditor = tab === 'matrices' && Boolean(matrixId);

  function handleTabChange(
    id: RiesgosTab,
    selection?: OccupationalDraft | AreaDraft,
    selectedYear?: number,
  ) {
    setDraft(selection);
    const next = new URLSearchParams(searchParams);
    if (['areas', 'eficacia'].includes(next.get('vista') ?? '')) next.delete('vista');
    next.delete('matriz');
    next.delete('ficha');
    if (selection && 'area_link' in selection) {
      next.set('area', selection.area_id);
      next.set('cargo', selection.position_id);
      next.set('year', String(selection.profileYear));
    } else if (
      !['gtc45', 'intervencion', 'seguimiento'].includes(id) ||
      selection
    ) {
      next.delete('area');
      next.delete('cargo');
    }
    if (selectedYear) next.set('year', String(selectedYear));
    next.set('seccion', id);
    setSearchParams(next, { replace: true });
  }

  return (
    <ModuleTabsShell className="module-page riesgos-page">
      <ModuleTabs
        label="Secciones de gestión de riesgos"
        items={available.filter((t) => !['matrices', 'higiene'].includes(t.id))}
        active={tab}
        onChange={(id) => handleTabChange(id)}
      />

      <details open={tab === 'matrices' || tab === 'higiene'}>
        <summary style={{ cursor: 'pointer' }}>
          Herramientas complementarias
        </summary>
        <div className="row-actions">
          {TABS.filter((t) => ['matrices', 'higiene'].includes(t.id)).map(
            (t) => (
              <button
                className="button button--ghost"
                type="button"
                key={t.id}
                aria-pressed={tab === t.id}
                onClick={() => handleTabChange(t.id)}
              >
                {t.label}
              </button>
            ),
          )}
        </div>
      </details>
      {tab === 'exposicion' && <EmployeeExposure />}
      {tab === 'eventos' && <EventSummary />}
      {tab === 'catalogo' && (
        <>
          <details className="card" style={{ padding: 14, minWidth: 0 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
              Catálogo por ocupación · CUOC 2025 · 683 ocupaciones
            </summary>
            <OccupationPicker
              onPick={(item) => handleTabChange('gtc45', item)}
            />
          </details>
          <details
            className="card"
            open={legacy === 'hazard'}
            style={{ padding: 14 }}
          >
            <summary style={{ cursor: 'pointer' }}>
              + Crear peligro propio
            </summary>
            <AnnualReviews kind="hazard" />
          </details>
          <MasterBoard
            onRisk={(item, year) => handleTabChange('gtc45', item, year)}
            table={showTable}
            changeTable={setTable}
          />
          <details>
            <summary>
              Consultar valoraciones, amenazas y eventos registrados en mi
              empresa
            </summary>
            <PreventionCatalog table={showTable} changeTable={setTable} />
          </details>
        </>
      )}
      {tab === 'gtc45' && (
        <details open={legacy === 'residual'}>
          <summary>Consultar registro residual anterior · escala 1 a 5</summary>
          <AnnualReviews kind="residual" />
        </details>
      )}
      {tab === 'seguimiento' && searchParams.get('vista') === 'eficacia' ? <ControlEffectiveness /> :
       tab === 'seguimiento' && searchParams.get('vista') === 'areas' ? <AreaResults /> : ['gtc45', 'intervencion', 'seguimiento'].includes(tab) && (
        <TenantRisksPage
          section={tab}
          initialDraft={draft}
          clearDraft={() => setDraft(undefined)}
        />
      )}
      {tab === 'matrices' &&
        (showMatrixEditor ? (
          <TenantSstMatrixEditorPage matrixId={matrixId ?? undefined} />
        ) : (
          <TenantSstMatricesPage />
        ))}
      {(tab === 'higiene' || tab === 'areas') && (
        <TenantHygienePage
          areasOnly={tab === 'areas'}
          onRisk={(item) => handleTabChange('gtc45', item)}
        />
      )}
    </ModuleTabsShell>
  );
}
