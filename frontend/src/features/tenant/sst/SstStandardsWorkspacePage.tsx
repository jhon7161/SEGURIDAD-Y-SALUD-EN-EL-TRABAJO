import { currentYear } from '../../../lib/year';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { confirmAction } from '../../../lib/confirm';
import { useGetSstSelfAssessmentQuery } from '../../api/tenantApi';
import { SstCoverageMatrix } from './SstCoverageMatrix';
import { SstDocumentaryRequirementsView } from './SstDocumentaryRequirementsView';
import { SstGlossaryView } from './SstGlossaryView';
import { SstStandardsMapPage } from './SstStandardsMapPage';
import { SstStandardsNavBar } from './SstStandardsNavBar';
import {
  buildSstComponentProgressMap,
  componentForStandard,
  criticalSstComponent,
  getSstComponent,
} from './sstComponentProgress';
import {
  clearSstMapState,
  writeSstMapState,
  type SstMapViewState,
} from './sstStandardsMapState';
import type { SstComponentId } from './sstComponentsCatalog';
import { StandardWorkspace } from './StandardWorkspacePage';

const STANDARD_CODE = /^\d+\.\d+\.\d+$/;
const CURRENT_YEAR = currentYear;

type MapFiltersState = Omit<SstMapViewState, 'scrollY'>;

function buildYears(current: number): number[] {
  const values = new Set<number>();
  for (let index = 0; index < 6; index += 1) values.add(CURRENT_YEAR - index);
  values.add(current);
  return [...values].sort((a, b) => b - a);
}

/**
 * Espacio único de estándares del SG-SST:
 * Mapa PHVA + botonera persistente + estándar incrustado en la misma página.
 *
 * URLs compatibles:
 * - ?seccion=mapa&year=2026[&componente=06]
 * - ?seccion=estandares&estandar=4.1.2&year=2026&tab=registro[&componente=06]
 */
export function SstStandardsWorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100
      ? rawYear
      : CURRENT_YEAR;
  const rawStandard = searchParams.get('estandar');
  const standardCode =
    rawStandard && STANDARD_CODE.test(rawStandard) ? rawStandard : null;
  const tabParam = searchParams.get('tab');
  const coverageView = searchParams.get('vista') === 'cobertura';
  const rawComponent = searchParams.get('componente');
  const urlComponent = getSstComponent(rawComponent);

  const { data: assessmentData } = useGetSstSelfAssessmentQuery(
    { year },
    {
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );
  const assessmentItems = useMemo(
    () => assessmentData?.items ?? [],
    [assessmentData?.items],
  );
  const componentProgress = useMemo(
    () => buildSstComponentProgressMap(assessmentItems),
    [assessmentItems],
  );
  const criticalComponent = useMemo(
    () => criticalSstComponent(componentProgress),
    [componentProgress],
  );

  const standardComponent = standardCode
    ? componentForStandard(standardCode)
    : null;
  const activeDefinition = standardCode
    ? (standardComponent ?? urlComponent)
    : urlComponent;
  const activeProgress = activeDefinition
    ? (componentProgress.find(
        (entry) => entry.definition.id === activeDefinition.id,
      ) ?? null)
    : null;

  const [documentsOpen, setDocumentsOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  // La altura real de la botonera y de las pestañas alimenta los offsets
  // sticky del estándar para que la barra de guardado quede justo debajo.
  useEffect(() => {
    const root = rootRef.current;
    const nav = navRef.current;
    if (!root || !nav) return;
    const apply = () => {
      const height = nav.getBoundingClientRect().height;
      if (height > 0) {
        root.style.setProperty('--sst-nav-height', `${Math.round(height)}px`);
      }
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let tabbar: HTMLElement | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const applyTabbar = () => {
      if (!tabbar) {
        root.style.removeProperty('--sst-tabbar-height');
        return;
      }
      const height = Math.round(tabbar.getBoundingClientRect().height);
      if (height > 0) {
        root.style.setProperty('--sst-tabbar-height', `${height}px`);
      }
    };
    const attachTabbar = () => {
      const next = root.querySelector<HTMLElement>(
        '.sst-embedded-standard .standard-tabbar',
      );
      if (next === tabbar) return;
      resizeObserver?.disconnect();
      tabbar = next;
      if (tabbar) {
        resizeObserver = new ResizeObserver(applyTabbar);
        resizeObserver.observe(tabbar);
      }
      applyTabbar();
    };
    attachTabbar();
    const mutationObserver = new MutationObserver(attachTabbar);
    mutationObserver.observe(root, { childList: true, subtree: true });
    return () => {
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
      root.style.removeProperty('--sst-tabbar-height');
    };
  }, []);

  const dirtyRef = useRef(false);
  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);
  useEffect(() => {
    dirtyRef.current = false;
  }, [standardCode]);

  const mapStateRef = useRef<MapFiltersState>({
    year,
    search: '',
    statusFilter: 'all',
    cycleFilter: 'all',
    sourceFilter: 'all',
  });
  const savedMapStateRef = useRef<SstMapViewState | null>(null);

  const handleMapStateChange = useCallback((state: MapFiltersState) => {
    mapStateRef.current = state;
  }, []);

  async function confirmLeaveStandard(): Promise<boolean> {
    if (!standardCode || !dirtyRef.current) return true;
    return confirmAction({
      title: 'Cambios sin guardar',
      message:
        'Tienes cambios sin guardar en este estándar. Si sales ahora se descartarán.',
      confirmLabel: 'Salir sin guardar',
      cancelLabel: 'Seguir editando',
      tone: 'danger',
    });
  }

  function rememberMapState(scrollY: number = window.scrollY) {
    const state: SstMapViewState = { ...mapStateRef.current, scrollY };
    savedMapStateRef.current = state;
    writeSstMapState(state);
  }

  const yearOptions = useMemo(() => buildYears(year), [year]);

  async function handleYearChange(nextYear: number) {
    if (nextYear === year) return;
    if (!(await confirmLeaveStandard())) return;
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  async function handleBackToMap() {
    if (!(await confirmLeaveStandard())) return;
    if (savedMapStateRef.current) {
      writeSstMapState(savedMapStateRef.current);
    }
    const next = new URLSearchParams();
    next.set('seccion', 'mapa');
    next.set('year', String(year));
    const componentId = urlComponent?.id ?? null;
    if (componentId) next.set('componente', componentId);
    setSearchParams(next, { replace: true });
  }

  function handleBackFromCoverage() {
    const next = new URLSearchParams(searchParams);
    next.delete('vista');
    next.set('seccion', 'mapa');
    next.set('year', String(year));
    setSearchParams(next, { replace: true });
  }

  async function handleSelectComponent(id: SstComponentId | null) {
    if (!(await confirmLeaveStandard())) return;
    const wasStandardOpen = Boolean(standardCode);
    savedMapStateRef.current = null;
    clearSstMapState();
    const next = new URLSearchParams();
    next.set('seccion', 'mapa');
    next.set('year', String(year));
    if (id) next.set('componente', id);
    setSearchParams(next, { replace: wasStandardOpen ? true : false });
    if (!wasStandardOpen) {
      window.requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    }
  }

  async function handleSelectStandard(code: string) {
    if (code === standardCode) return;
    if (!(await confirmLeaveStandard())) return;
    const fromMap = !standardCode;
    if (fromMap) {
      // Recordar filtros y posición del mapa antes de incrustar el estándar.
      rememberMapState(window.scrollY);
    }
    const next = new URLSearchParams();
    next.set('seccion', 'estandares');
    next.set('year', String(year));
    next.set('estandar', code);
    if (urlComponent) next.set('componente', urlComponent.id);
    if (!fromMap && tabParam) next.set('tab', tabParam);
    setSearchParams(next, { replace: !fromMap });
  }

  // Al abrir o cambiar de estándar, llevar la vista al inicio del estándar
  // respetando la botonera fija (scroll-margin-top en CSS).
  const lastScrolledStandard = useRef<string | null>(null);
  useEffect(() => {
    if (!standardCode) {
      lastScrolledStandard.current = null;
      return;
    }
    if (lastScrolledStandard.current === standardCode) return;
    lastScrolledStandard.current = standardCode;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById('sst-embedded-standard')
        ?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [standardCode]);

  return (
    <div className="sst-standards-workspace" ref={rootRef}>
      <SstStandardsNavBar
        navRef={navRef}
        year={year}
        yearOptions={yearOptions}
        onYearChange={(nextYear) => {
          void handleYearChange(nextYear);
        }}
        components={componentProgress}
        activeComponent={activeProgress}
        standardCode={standardCode}
        onBackToMap={() => {
          void handleBackToMap();
        }}
        onSelectComponent={(id) => {
          void handleSelectComponent(id);
        }}
        onSelectStandard={(code) => {
          void handleSelectStandard(code);
        }}
      />

      {standardCode ? (
        <div id="sst-embedded-standard" className="sst-embedded-standard">
          <StandardWorkspace
            key={standardCode}
            code={standardCode}
            year={year}
            requestedTab={tabParam}
            embedded
            syncTabToUrl
            onDirtyChange={handleDirtyChange}
          />
        </div>
      ) : coverageView ? (
        <SstCoverageMatrix
          year={year}
          initialComponent={urlComponent?.id ?? null}
          onBack={handleBackFromCoverage}
        />
      ) : (
        <SstStandardsMapPage
          componentId={urlComponent?.id ?? null}
          criticalComponent={
            criticalComponent
              ? {
                  id: criticalComponent.definition.id,
                  shortName: criticalComponent.definition.shortName,
                  pct: criticalComponent.compliancePct,
                }
              : null
          }
          onSelectComponent={(id) => {
            void handleSelectComponent(id as SstComponentId);
          }}
          onOpenDocuments={() => setDocumentsOpen(true)}
          onOpenGlossary={() => setGlossaryOpen(true)}
          onStateChange={handleMapStateChange}
        />
      )}

      <SstDocumentaryRequirementsView
        open={documentsOpen}
        year={year}
        items={assessmentItems}
        onClose={() => setDocumentsOpen(false)}
      />
      <SstGlossaryView
        open={glossaryOpen}
        year={year}
        onClose={() => setGlossaryOpen(false)}
      />
    </div>
  );
}
