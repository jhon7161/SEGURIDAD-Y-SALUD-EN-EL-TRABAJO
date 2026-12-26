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
import { TenantRisksPage } from './TenantRisksPage';
import { TenantSstMatricesPage } from './TenantSstMatricesPage';
import { TenantSstMatrixEditorPage } from './TenantSstMatrixEditorPage';

type RiesgosTab =
  | 'gtc45'
  | 'matrices'
  | 'higiene'
  | 'eventos'
  | 'catalogo'
  | 'residual'
  | 'hazard';

const TABS: Array<ModuleTabItem<RiesgosTab>> = [
  { id: 'catalogo', label: 'Tablero maestro' },
  { id: 'gtc45', label: 'GTC 45' },
  { id: 'residual', label: 'Riesgo residual' },
  { id: 'hazard', label: 'Peligro propio' },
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState<OccupationalDraft>();
  const [tab] = useModuleTab<RiesgosTab>(TABS, 'gtc45', 'seccion');
  const showTable = searchParams.get('vista') !== 'tarjetas';
  function setTable(value: boolean) {
    const next = new URLSearchParams(searchParams);
    next.set('vista', value ? 'matriz' : 'tarjetas');
    setSearchParams(next, { replace: true });
  }
  const matrixId = tab === 'matrices' ? searchParams.get('matriz') : null;
  const showMatrixEditor = tab === 'matrices' && Boolean(matrixId);

  function handleTabChange(id: RiesgosTab, selection?: OccupationalDraft) {
    setDraft(selection);
    const next = new URLSearchParams(searchParams);
    next.delete('matriz');
    next.set('seccion', id);
    setSearchParams(next, { replace: true });
  }

  return (
    <ModuleTabsShell className="module-page riesgos-page">
      <ModuleTabs
        label="Secciones de gestión de riesgos"
        items={TABS}
        active={tab}
        onChange={(id) => handleTabChange(id)}
      />
      {(tab === 'residual' || tab === 'hazard') && <AnnualReviews kind={tab} />}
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
          <MasterBoard
            onRisk={(item) => handleTabChange('gtc45', item)}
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
        <TenantRisksPage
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
      {tab === 'higiene' && <TenantHygienePage />}
    </ModuleTabsShell>
  );
}
