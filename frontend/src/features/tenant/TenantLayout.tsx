import { buildNavigation, resolveNavigation, destination } from './navigation';
import { SubnavTarget } from '../../components/Subnav';
import './suite.css';
import { SafetyNav, ModuleSelector, NavIcon } from './SafetyNav';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { AppHeader } from '../../components/AppHeader';
import { PageLoading } from '../../components/LoadingScreen';
import { useGetTenantSettingsQuery } from '../api/tenantApi';
import { badgeClass, billingStatusLabels } from './labels';
import { NotificationsPanel } from './NotificationsPanel';
const SstAssistantPanel = lazy(() =>
  import('./sst/assistant/SstAssistantPanel').then((module) => ({
    default: module.SstAssistantPanel,
  })),
);

/**
 * Traduce las URLs canónicas consolidadas (con ?seccion=...) a las rutas
 * equivalentes que conoce el conocimiento del Asistente SST, para que su
 * contexto ("Estás en…") y las sugerencias sigan funcionando sin cambios.
 */
function legacyAssistantPath(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  const seccion = params.get('seccion');
  if (pathname === '/app/sst') {
    if (seccion === 'dashboard') return '/app/sst/consolidado';
    if (seccion === 'mediciones') return '/app/sst/cumplimiento/mediciones';
    if (seccion === 'auditoria') return '/app/sst/cumplimiento/auditoria';
    if (seccion === 'condicionales') {
      return '/app/sst/cumplimiento/condicionales';
    }
    if (seccion === 'estandares') {
      const estandar = params.get('estandar');
      return estandar
        ? `/app/sst/cumplimiento/estandares/${estandar}`
        : '/app/sst/cumplimiento/mapa';
    }
    if (seccion === 'mapa') return '/app/sst/cumplimiento/mapa';
    // «ciclo», «diseno» y la entrada sin sección usan la ficha del ciclo
    // anual del SG-SST (/app/sst), no el Mapa PHVA.
    return '/app/sst';
  }
  if (pathname === '/app/sst/salud') {
    if (seccion === 'entorno') return '/app/sst/entorno-saludable';
    return `/app/sst/salud/${seccion ?? 'emo'}`;
  }
  if (pathname === '/app/sst/direccion') {
    if (seccion === 'rendicion') return '/app/sst/direccion?seccion=rendicion';
    return seccion === 'actividad-economica'
      ? '/app/sst/direccion/actividad-economica'
      : '/app/sst/direccion/politica';
  }
  if (pathname === '/app/sst/riesgos') {
    if (seccion === 'matrices') return '/app/sst/riesgos/matrices';
    if (seccion === 'higiene') return '/app/sst/riesgos/higiene';
    return '/app/sst/riesgos';
  }
  if (pathname === '/app/sst/operacion/epp') {
    return params.get('tab') === 'deliver'
      ? '/app/sst/operacion/entrega-epp'
      : '/app/sst/operacion/epp';
  }
  if (pathname === '/app/sst/comunicacion') {
    const caso = params.get('caso');
    if (caso === 'nuevo') return '/app/sst/casos/nuevo';
    if (caso) return `/app/sst/casos/${caso}`;
    return '/app/sst/comunicacion';
  }
  if (pathname === '/app/comites') {
    return seccion === 'convivencia'
      ? '/app/convivencia'
      : '/app/sst/personas/comites';
  }
  if (pathname === '/app/mi-perfil') {
    if (seccion === 'induccion') return '/app/mi-induccion';
    if (seccion === 'capacitacion') return '/app/mi-capacitacion';
    return '/app/mi-perfil';
  }
  if (pathname === '/app/colaboradores') {
    if (seccion === 'historial') return '/app/equipo/historial';
    if (seccion === 'estabilidad') return '/app/estabilidad-laboral';
    return '/app/colaboradores';
  }
  if (pathname === '/app/estructura') {
    if (seccion === 'sedes') return '/app/sedes';
    if (seccion === 'perfiles') return '/app/perfiles';
    if (params.get('cargo')) return `/app/th/cargos/${params.get('cargo')}`;
    return '/app/th/estructura';
  }
  if (pathname === '/app/cumplimiento') {
    const obligacion = params.get('obligacion');
    if (obligacion) return `/app/cumplimiento/obligaciones/${obligacion}`;
    if (seccion === 'calendario') return '/app/cumplimiento/calendario';
    if (seccion === 'cierre') return '/app/cumplimiento/cierre';
    return '/app/cumplimiento';
  }
  if (pathname === '/app/reclutamiento') {
    if (seccion === 'entrevistas') return '/app/reclutamiento/entrevistas';
    if (seccion === 'metricas') return '/app/reclutamiento/metricas';
    return '/app/reclutamiento';
  }
  return pathname;
}

export function TenantLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const layoutSearchParams = new URLSearchParams(location.search);
  const standardContext = layoutSearchParams.get('standard');
  const contextYear = layoutSearchParams.get('year') ?? '';
  const yearParam = /^\d{4}$/.test(contextYear) ? '&year=' + contextYear : '';
  const canonicalSstStandard =
    location.pathname === '/app/sst' &&
    layoutSearchParams.get('seccion') === 'estandares';
  const showStandardContext =
    Boolean(standardContext) &&
    !canonicalSstStandard &&
    !location.pathname.startsWith('/app/sst/cumplimiento/estandares') &&
    !location.pathname.startsWith('/app/sst/mejora');
  const context = useAppSelector((state) => state.auth.context);
  const moduleClass = location.pathname.startsWith('/app/sst')
    ? 'workspace--sst'
    : [
          '/app/cumplimiento',
          '/app/comites',
          '/app/convivencia',
          '/app/pesv',
        ].some((path) => location.pathname.startsWith(path))
      ? 'workspace--compliance'
      : location.pathname.startsWith('/app/turnos') ||
          location.pathname.startsWith('/app/nomina')
        ? 'workspace--nm'
        : location.pathname.startsWith('/app/juridica')
          ? 'workspace--jr'
          : [
                '/app/usuarios',
                '/app/roles',
                '/app/configuracion',
                '/app/estructura',
              ].some((path) => location.pathname.startsWith(path))
            ? 'workspace--shared'
            : 'workspace--th';
  const permissions = context?.permissions ?? [];
  const hasPermission = (code: string) => permissions.includes(code);
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [navSearch, setNavSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  const [sidebarVisible, setSidebarVisible] = useState(() => {
    try {
      return window.localStorage.getItem('vamostio-sidebar-hidden') !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'vamostio-sidebar-hidden',
        sidebarVisible ? '0' : '1',
      );
    } catch {
      // La preferencia es opcional.
    }
  }, [sidebarVisible]);

  const canReadSettings = hasPermission('settings.read');
  const canSeeEmployees = hasPermission('employee.read');
  const canSeeProfiles = hasPermission('job_profile.read');
  const canSeeSites = hasPermission('site.read');
  const isCompanyAdmin = Boolean(
    (context?.roles ?? []).includes('company_admin') || context?.platform_admin,
  );
  const canReviewRequests =
    Boolean(context?.can_review_requests) ||
    hasPermission('employee_request.review');
  const hasEmployee = Boolean(context?.employee_id);
  const isEmployeeView = !canReadSettings && !canSeeEmployees;
  // El rol auditor es el perfil externo del Ministerio. Otros roles con
  // `sst.audit` conservan la navegación normal de la empresa.
  const isMinistryAuditor = Boolean((context?.roles ?? []).includes('auditor'));
  const canSeeConvivencia =
    hasPermission('convivencia.case.read') ||
    hasPermission('sst.read') ||
    hasPermission('sst.manage') ||
    hasPermission('compliance.close');
  const enabledFeatures = context?.enabled_features ?? [];
  const pesvEnabled =
    enabledFeatures.includes('pesv') &&
    (hasPermission('sst.read') ||
      hasPermission('pesv.manage') ||
      hasPermission('sst.manage'));

  const { data } = useGetTenantSettingsQuery(undefined, {
    skip: !canReadSettings,
  });

  const companyName =
    data?.company.display_name ??
    (isEmployeeView ? 'Portal del colaborador' : 'Panel de empresa');
  const modules = buildNavigation({
    has: hasPermission,
    employee: hasEmployee,
    auditor: isMinistryAuditor,
    canReview: canReviewRequests,
    canHire:
      (hasPermission('hiring.legal') ||
        Boolean(context?.roles.includes('company_admin'))) &&
      !context?.read_only,
    canStructure:
      hasPermission('area.read') ||
      canSeeProfiles ||
      (isCompanyAdmin && canSeeSites),
    committees: canSeeConvivencia,
    pesv: pesvEnabled,
  });
  const current = resolveNavigation(
    modules,
    location.pathname,
    location.search,
    location.hash,
  );
  const area =
    current?.area ??
    modules.find(
      (m) => m.label === 'SG-SST' && location.pathname.startsWith('/app/sst'),
    ) ??
    modules[0];
  const currentItem = current?.item;
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const matches =
    area?.sections.filter((group) =>
      normalize(
        [group.label, ...group.items.map((x) => x.label)].join(' '),
      ).includes(normalize(navSearch.trim())),
    ) ?? [];
  const mobile = () => window.matchMedia('(max-width: 800px)').matches;
  function resetMenu() {
    setMobileMenuOpen(false);
    setNavSearch('');
  }
  const sectionKey = ['seccion', 'paso', 'grupo']
    .map((name) => layoutSearchParams.get(name))
    .join('/');
  const activeSection = current?.section.label;
  useEffect(() => {
    const side = document.getElementById('workspace-navigation');
    const selected = side?.querySelector<HTMLElement>('a[aria-current]');
    if (!side || !selected) return;
    const box = selected.getBoundingClientRect(),
      frame = side.getBoundingClientRect();
    if (box.bottom > frame.bottom || box.top < frame.top)
      side.scrollTop += box.top - frame.top - 60;
  }, [activeSection, mobileMenuOpen]);
  useEffect(() => {
    if (location.hash) return;
    document.getElementById('workspace-content')?.scrollTo(0, 0);
  }, [location.pathname, location.hash, sectionKey]);
  useEffect(() => {
    if (
      !location.hash ||
      !['/app/nomina', '/app/turnos', '/app/juridica'].includes(
        location.pathname,
      )
    )
      return;
    const id = location.hash.slice(1);
    const reveal = () => {
      const element = document.getElementById(id);
      element?.scrollIntoView({ block: 'start' });
      return Boolean(element);
    };
    const main = document.getElementById('workspace-content');
    if (!main || reveal()) return;
    const observer = new MutationObserver(() => {
      if (reveal()) observer.disconnect();
    });
    observer.observe(main, { subtree: true, childList: true });
    return () => observer.disconnect();
  }, [location.pathname, location.hash]);
  const sectionNames: Record<string, string> = {
    ciclo: 'Ciclo anual',
    revision: 'Matriz legal',
    diseno: 'Diseño anual',
    mapa: 'Mapa de estándares',
    estandares: 'Estándares',
    mediciones: 'Indicadores',
    auditoria: 'Auditoría',
    condicionales: 'Requisitos condicionales',
    matrices: 'Matrices flexibles',
    directorio: 'Directorio',
    historial: 'Historial del equipo',
    estabilidad: 'Estabilidad laboral',
    sedes: 'Sedes',
    areas: 'Áreas y cargos',
    exposicion: 'Perfil de exposición',
    perfiles: 'Perfiles de cargo',
    gtc45: 'Matriz de peligros',
    intervencion: 'Intervención',
    seguimiento: 'Seguimiento de riesgos',
    residual: 'Riesgo residual',
    hazard: 'Peligro propio',
    threat: 'Amenazas',
    higiene: 'Higiene ocupacional',
    politica: 'Política',
    rendicion: 'Rendición de cuentas',
    'actividad-economica': 'Actividad económica',
    convivencia: 'Convivencia laboral',
    copasst: 'COPASST',
    emo: 'Exámenes ocupacionales',
    sve: 'Vigilancia epidemiológica',
    sociodemografico: 'Perfil sociodemográfico',
    reubicaciones: 'Reubicaciones',
    entorno: 'Entorno saludable',
    profesiograma: 'Profesiograma',
  };
  const sections: Record<string, string> = {
    riesgos: 'Riesgos',
    salud: 'Salud ocupacional',
    direccion: 'Dirección',
    mejora: 'Planes y mejora',
    emergencias: 'Emergencias',
    inspecciones: 'Inspecciones',
    eventos: 'Eventos laborales',
    comunicacion: 'Comunicación',
    epp: 'Elementos de protección',
    ruta: 'Ruta SST',
    campana: 'Campaña',
    matrices: 'Matrices',
    induccion: 'Inducción',
    rendicion: 'Rendición de cuentas',
  };
  const inSst = location.pathname.startsWith('/app/sst');
  const section = layoutSearchParams.get('seccion') || '';
  const year = layoutSearchParams.get('year') || '';
  const standard =
    section === 'estandares' ? layoutSearchParams.get('estandar') : null;
  const matrixEditor =
    location.pathname === '/app/sst/riesgos' &&
    section === 'matrices' &&
    layoutSearchParams.has('matriz');
  const detail = matrixEditor
    ? 'Editor de matriz'
    : standard && /^\d+\.\d+\.\d+$/.test(standard)
      ? 'Estándar ' + standard
      : Object.hasOwn(sectionNames, section)
        ? sectionNames[section]
        : '';
  const leaf = location.pathname.split('/').pop() || '';
  const page =
    (section === 'diseno' && layoutSearchParams.get('paso') === 'capacitacion'
      ? 'Plan de capacitación'
      : '') ||
    detail ||
    (location.pathname === '/app/sst'
      ? 'Ciclo anual'
      : inSst && Object.hasOwn(sections, leaf)
        ? sections[leaf]
        : location.pathname === '/app'
          ? 'Inicio'
          : currentItem?.label || 'Mi espacio');
  useEffect(() => {
    const previous = document.title;
    document.title = [
      page,
      inSst && /^20\d\d$/.test(year) ? year : '',
      'OPTIMUS',
    ]
      .filter(Boolean)
      .join(' · ');
    return () => {
      document.title = previous;
    };
  }, [page, inSst, year]);

  const focusedDelivery =
    location.pathname === '/app/sst/operacion/epp' &&
    new URLSearchParams(location.search).get('tab') === 'deliver';
  const showBack = !focusedDelivery && location.pathname !== '/app';

  function handleBack() {
    const historyIndex =
      (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate('/app');
  }

  if (
    location.pathname === '/app' &&
    area &&
    !current &&
    (isMinistryAuditor || (!hasEmployee && !canSeeEmployees))
  ) {
    return (
      <Navigate replace to={destination(area.sections[0].items[0].to, year)} />
    );
  }
  return (
    <div
      className="app-shell app-shell--enterprise suite"
      data-compact={!sidebarVisible}
      data-drawer={mobileMenuOpen}
      onKeyDown={(event) => {
        if (event.key === 'Escape') resetMenu();
      }}
    >
      <a className="skip-link" href="#workspace-content">
        Saltar al contenido
      </a>
      <AppHeader
        surface="tenant"
        companyName={companyName}
        modules={
          <ModuleSelector
            onSelect={resetMenu}
            areas={modules}
            active={area}
            year={year}
          />
        }
        tools={
          <button
            type="button"
            className={`sst-assistant-launcher${
              assistantOpen ? ' sst-assistant-launcher--hidden' : ''
            }`}
            onClick={() => setAssistantOpen(true)}
            aria-label="Abrir Asistente SST"
            aria-haspopup="dialog"
            aria-controls="sst-assistant-panel"
            aria-expanded={assistantOpen}
            tabIndex={assistantOpen ? -1 : 0}
            aria-hidden={assistantOpen || undefined}
            title="Asistente SST: normativa, funcionamiento de la app y diagnóstico de tu empresa"
          >
            <span className="sst-assistant-launcher__icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true" focusable="false">
                <path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-6 3v-3a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3Z" />
                <path d="M8 9h8m-8 4h5" />
              </svg>
            </span>
            <span className="sst-assistant-launcher__copy">
              <strong>Asistente SST</strong>
            </span>
          </button>
        }
      />
      <div
        className={`workspace ${moduleClass} suite-grid${location.pathname === '/app' ? ' workspace--dashboard' : ''}${location.pathname === '/app/colaboradores' ? ' workspace--directory' : ''}${focusedDelivery ? ' workspace--focused' : ''}`}
      >
        <SafetyNav
          section={current?.section}
          item={currentItem}
          year={year}
          target={setTarget}
          open={mobile() ? mobileMenuOpen : sidebarVisible}
          toggle={() =>
            mobile()
              ? setMobileMenuOpen(!mobileMenuOpen)
              : setSidebarVisible(!sidebarVisible)
          }
        />
        {mobileMenuOpen && (
          <button
            className="suite-curtain"
            type="button"
            aria-label="Cerrar componentes"
            onClick={resetMenu}
          />
        )}
        <aside id="workspace-navigation" className="suite-side">
          <div className="suite-caption">
            <strong>{area?.label}</strong>
            <button type="button" onClick={resetMenu} aria-label="Cerrar menú">
              ×
            </button>
          </div>
          <input
            type="search"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Buscar componente"
            aria-label="Buscar componente"
            className="input"
          />
          <nav aria-label="Componentes">
            {matches.map((group) => (
              <Link
                key={group.label}
                title={group.label}
                aria-label={group.label}
                aria-current={current?.section === group ? 'true' : undefined}
                onClick={resetMenu}
                to={destination(group.items[0].to, year)}
              >
                <NavIcon name={group.label} />
                <span>{group.label}</span>
              </Link>
            ))}
            {!matches.length && <p>Sin componentes disponibles</p>}
          </nav>
          <div className="suite-info">
            <NotificationsPanel />
            {context?.billing_status && (
              <span className={badgeClass(context.billing_status)}>
                {billingStatusLabels[context.billing_status] ??
                  context.billing_status}
              </span>
            )}
            {context?.tenant_wide && <span>Alcance de empresa</span>}
          </div>
        </aside>
        <main className="workspace-main" id="workspace-content" tabIndex={-1}>
          {!focusedDelivery && (
            <nav className="workspace-context" aria-label="Ubicación actual">
              {showBack && (
                <button
                  type="button"
                  className="workspace-back"
                  onClick={handleBack}
                  aria-label="Volver atrás"
                  title="Volver a la página anterior"
                >
                  <span aria-hidden="true">←</span> Volver
                </button>
              )}
              <span>{area?.label}</span>
              {current?.section.label !== page && (
                <span>{current?.section.label}</span>
              )}
              <strong aria-current="page">{page}</strong>
              {inSst && /^20\d\d$/.test(year) && (
                <span className="path-year">Vigencia {year}</span>
              )}
            </nav>
          )}
          {showStandardContext && standardContext && (
            <div className="standard-context-banner" role="status">
              <span>
                Estás justificando el estándar{' '}
                <strong>{standardContext}</strong>.
              </span>
              <div className="row-actions">
                <Link
                  to={`/app/sst?seccion=estandares&estandar=${encodeURIComponent(standardContext)}&tab=registro${yearParam}`}
                  className="button button--ghost button--small"
                >
                  Volver al estándar {standardContext}
                </Link>
                <Link
                  to={`/app/sst?seccion=mapa${yearParam}`}
                  className="button button--ghost button--small"
                >
                  Mapa PHVA
                </Link>
              </div>
            </div>
          )}
          {context?.read_only && (
            <div className="alert alert--warning" role="status">
              La empresa está en modo de solo lectura. Puedes consultar la
              información, pero no guardar cambios hasta regularizar la
              facturación.
            </div>
          )}
          <Suspense fallback={<PageLoading />}>
            <SubnavTarget.Provider value={target}>
              <Outlet />
            </SubnavTarget.Provider>
          </Suspense>
        </main>
      </div>
      {assistantOpen && (
        <Suspense
          fallback={
            <div className="sst-assistant-boot" role="status">
              Cargando Asistente SST…
            </div>
          }
        >
          <SstAssistantPanel
            pathname={legacyAssistantPath(location.pathname, location.search)}
            search={location.search}
            onClose={closeAssistant}
          />
        </Suspense>
      )}
    </div>
  );
}
