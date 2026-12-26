import { SafetyNav } from './SafetyNav';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { AppHeader } from '../../components/AppHeader';
import { PageLoading } from '../../components/LoadingScreen';
import { useGetTenantSettingsQuery } from '../api/tenantApi';
import { badgeClass, billingStatusLabels } from './labels';
import { NotificationsPanel } from './NotificationsPanel';
import { SstDomainIcon } from './sst/SstDomainIcon';
import type { SstDomainIconName } from './sst/sstDomains';

const SstAssistantPanel = lazy(() =>
  import('./sst/assistant/SstAssistantPanel').then((module) => ({
    default: module.SstAssistantPanel,
  })),
);

const NAVIGATION_ICONS: Record<string, SstDomainIconName> = {
  me: 'people',
  audit_ministry: 'compliance',
  principal: 'direction',
  selection: 'people',
  onboarding: 'compliance',
  people: 'people',
  organization: 'operations',
  analytics: 'improvement',
  sst: 'health',
  compliance: 'compliance',
  nm: 'operations',
  admin: 'direction',
};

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
    : ['/app/cumplimiento', '/app/comites', '/app/convivencia', '/app/pesv'].some(
          (path) => location.pathname.startsWith(path),
        )
      ? 'workspace--compliance'
      : (location.pathname.startsWith('/app/turnos') || location.pathname.startsWith('/app/nomina'))
        ? 'workspace--nm'
        : location.pathname.startsWith('/app/juridica')
          ? 'workspace--jr'
          : ['/app/usuarios', '/app/roles', '/app/configuracion', '/app/estructura'].some((path) =>
                location.pathname.startsWith(path),
              )
            ? 'workspace--shared'
            : 'workspace--th';
  const permissions = context?.permissions ?? [];
  const hasPermission = (code: string) => permissions.includes(code);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('vamostio-nav-collapsed');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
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

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'vamostio-nav-collapsed',
        JSON.stringify(collapsedGroups),
      );
    } catch {
      // El menú sigue funcionando aunque el navegador bloquee localStorage.
    }
  }, [collapsedGroups]);

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const canReadSettings = hasPermission('settings.read');
  const canSeeEmployees = hasPermission('employee.read');
  const canSeeProfiles = hasPermission('job_profile.read');
  const canSeeSites = hasPermission('site.read');
  const isCompanyAdmin = Boolean(
    (context?.roles ?? []).includes('company_admin') ||
      context?.platform_admin,
  );
  const canReviewRequests =
    Boolean(context?.can_review_requests) ||
    hasPermission('employee_request.review');
  const hasEmployee = Boolean(context?.employee_id);
  const canSeeOwnRequests =
    hasEmployee && hasPermission('employee_request.read');
  const isEmployeeView = !canReadSettings && !canSeeEmployees;
  // El rol auditor es el perfil externo del Ministerio. Otros roles con
  // `sst.audit` conservan la navegación normal de la empresa.
  const isMinistryAuditor = Boolean(
    (context?.roles ?? []).includes('auditor'),
  );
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
  const slug = data?.company.slug;

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
  emptyLabel?: string;
}

  const navigation: NavGroup[] = isEmployeeView
    ? [
        {
          id: 'me',
          label: 'Mi espacio',
          items: [
            ...(hasEmployee
              ? [
                  { to: '/app/mi-perfil', label: 'Mi perfil', end: false },
                  {
                    to: '/app/vencimientos',
                    label: 'Mis documentos',
                    end: false,
                  },
                  {
                    to: '/app/afiliaciones',
                    label: 'Mis afiliaciones',
                    end: false,
                  },
                  {
                    to: '/app/sst/direccion?seccion=politica',
                    label: 'Política SST',
                    end: false,
                  },
                  {
                    to: '/app/comites?seccion=convivencia&vista=gestion',
                    label: 'Comités y convivencia',
                    end: false,
                  },
                  {
                    to: '/app/sst/comunicacion?caso=nuevo',
                    label: 'Reportar caso',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeProfiles && !hasEmployee
              ? [
                  {
                    to: '/app/estructura?seccion=perfiles',
                    label: 'Perfiles de cargo',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeOwnRequests || canReviewRequests
              ? [
                  {
                    to: '/app/novedades',
                    label: canReviewRequests ? 'Novedades' : 'Mis novedades',
                    end: false,
                  },
                ]
              : []),
          ],
        },
      ]
    : isMinistryAuditor
      ? [
          {
            id: 'audit_ministry',
            label: 'Auditoría Ministerio',
            items: [
              { to: '/app/sst?seccion=auditoria', label: 'Panel de auditoría' },
              ...(hasPermission('compliance.read')
                ? [
                    {
                      to: '/app/cumplimiento',
                      label: 'Cumplimiento anual',
                      end: false,
                    },
                  ]
                : []),
            ],
          },
        ]
      : [
        ...(canReadSettings
          ? [
              {
                id: 'principal',
                label: 'Principal',
                items: [{ to: '/app', label: 'Resumen', end: true }],
              },
            ]
          : []),
        {
          id: 'selection',
          label: 'Selección',
          items: [
            ...(hasPermission('recruitment.read')
              ? [
                  {
                    to: '/app/reclutamiento',
                    label: 'Reclutamiento y selección',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'onboarding',
          label: 'Vinculación',
          items: [
            ...(canSeeEmployees
              ? [
                  {
                    to: '/app/onboarding',
                    label: 'Pendientes de vinculación',
                    end: false,
                  },
                  {
                    to: '/app/afiliaciones',
                    label: 'Afiliaciones',
                    end: false,
                  },
                  {
                    to: '/app/vencimientos',
                    label: 'Vencimientos',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'people',
          label: 'Personas',
          items: [
            ...(canSeeEmployees
              ? [
                  {
                    to: '/app/colaboradores',
                    label: 'Colaboradores',
                    end: false,
                  },
                ]
              : []),
            ...(canReviewRequests || canSeeOwnRequests
              ? [{ to: '/app/novedades', label: 'Novedades', end: false }]
              : []),
            ...(hasEmployee
              ? [{ to: '/app/mi-perfil', label: 'Mi perfil', end: false }]
              : []),
          ],
        },
        {
          id: 'organization',
          label: 'Organización',
          items: [
            ...(hasPermission('area.read') ||
            canSeeProfiles ||
            (isCompanyAdmin && canSeeSites)
              ? [
                  {
                    to: '/app/estructura',
                    label: 'Estructura y organización',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'compliance',
          label: 'Cumplimiento',
          items: [
            ...(hasPermission('compliance.read')
              ? [
                  {
                    to: '/app/cumplimiento',
                    label: 'Cumplimiento anual',
                    end: false,
                  },
                ]
              : []),
            ...(hasPermission('sst.read') || hasPermission('sst.manage')
              ? [
                  {
                    to: '/app/sst/eventos',
                    label: 'AT / EL · Eventos',
                    end: false,
                  },
                ]
              : []),
            ...(pesvEnabled
              ? [
                  {
                    to: '/app/pesv',
                    label: 'PESV · Seguridad vial',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeConvivencia
              ? [
                  {
                    to: '/app/comites',
                    label: 'Comités y convivencia',
                    end: false,
                  },
                ]
              : []),
            ...(!hasPermission('compliance.read') &&
            !hasPermission('sst.read') &&
            !hasPermission('sst.manage') &&
            !pesvEnabled &&
            !canSeeConvivencia
              ? [
                  {
                    to: '/app/comites?seccion=convivencia&vista=gestion',
                    label: 'Canal confidencial',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst',
          label: 'SST · SG-SST',
          items: [
            {
              to: hasPermission('sst.read')
                ? '/app/sst'
                : '/app/sst/direccion?seccion=politica',
              label: hasPermission('sst.read')
                ? 'Ciclo SG-SST'
                : 'Mi espacio SST',
              end: true,
            },
            ...(hasPermission('sst.read') ? [
              { to: '/app/sst/riesgos', label: 'Riesgos y matrices' },
              { to: '/app/sst/inspecciones', label: 'Inspecciones' },
              { to: '/app/sst?seccion=mapa', label: 'Mapa PHVA' },
              { to: '/app/sst?seccion=revision', label: 'Normas y prevención' },
            ] : []),
          ],
        },
        {
          id: 'nm',
          label: 'Nómina',
          items: [
            ...(hasPermission('nm.shift.manage')
              ? [{ to: '/app/turnos', label: 'Turnos', end: false }]
              : []),
            ...(hasPermission('nm.payroll.read') ||
            hasPermission('nm.payroll.manage')
              ? [{ to: '/app/nomina', label: 'Nómina mensual', end: false }]
              : []),
          ],
        },
        {
          id: 'admin',
          label: 'Administración',
          items: [
            ...(hasPermission('role.read')
              ? [{ to: '/app/roles', label: 'Roles', end: false }]
              : []),
            ...(hasPermission('contract.read')
              ? [
                  {
                    to: '/app/juridica',
                    label: 'Jurídica · Contratos',
                    end: false,
                  },
                ]
              : []),
            ...(hasPermission('membership.read')
              ? [{ to: '/app/usuarios', label: 'Usuarios', end: false }]
              : []),
            ...(canReadSettings
              ? [
                  {
                    to: '/app/configuracion',
                    label: 'Configuración',
                    end: false,
                  },
                ]
              : []),
          ],
        },
      ].filter((group) => group.items.length > 0);

  const allCollapsed =
    navigation.length > 0 &&
    navigation.every((group) => collapsedGroups.includes(group.id));

  const normalizeSearch = (value: string) =>
    value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const searchTerm = normalizeSearch(navSearch.trim());
  const visibleNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        normalizeSearch(`${group.label} ${item.label}`).includes(searchTerm),
      ),
    }))
    .filter((group) => group.items.length > 0);
  // Varias entradas comparten ruta y se distinguen por sección.
  const currentItem = navigation.flatMap(group => group.items)
    .filter(item => {
      const [path, query] = item.to.split('?');
      const matches = location.pathname === path ||
        (!item.end && location.pathname.startsWith(path + '/'));
      return matches && [...new URLSearchParams(query)].every(
        ([key, value]) => layoutSearchParams.get(key) === value,
      );
    }).sort((a, b) => b.to.length - a.to.length)[0];
  const sectionNames: Record<string, string> = {
    ciclo: 'Ciclo anual', revision: 'Normas y prevención', diseno: 'Diseño anual',
    mapa: 'Mapa de estándares', estandares: 'Estándares', mediciones: 'Indicadores',
    auditoria: 'Auditoría', condicionales: 'Requisitos condicionales',
    matrices: 'Matrices flexibles', directorio: 'Directorio', historial: 'Historial del equipo',
    estabilidad: 'Estabilidad laboral', sedes: 'Sedes', perfiles: 'Perfiles de cargo',
    gtc45: 'Matriz de peligros', higiene: 'Higiene ocupacional', politica: 'Política',
    convivencia: 'Convivencia laboral', copasst: 'COPASST', emo: 'Exámenes ocupacionales',
    sve: 'Vigilancia epidemiológica', sociodemografico: 'Perfil sociodemográfico',
    reubicaciones: 'Reubicaciones', entorno: 'Entorno saludable', profesiograma: 'Profesiograma',
  };
  const sections: Record<string, string> = {
    riesgos: 'Riesgos', salud: 'Salud ocupacional', direccion: 'Dirección',
    mejora: 'Planes y mejora', emergencias: 'Emergencias', inspecciones: 'Inspecciones',
    eventos: 'Eventos laborales', comunicacion: 'Comunicación', epp: 'Elementos de protección',
    ruta: 'Ruta SST', campana: 'Campaña', matrices: 'Matrices', induccion: 'Inducción', rendicion: 'Rendición de cuentas',
  };
  const inSst = location.pathname.startsWith('/app/sst');
  const section = layoutSearchParams.get('seccion') || '';
  const year = layoutSearchParams.get('year') || '';
  const standard = section === 'estandares' ? layoutSearchParams.get('estandar') : null;
  const matrixEditor = location.pathname === '/app/sst/riesgos' && section === 'matrices' && layoutSearchParams.has('matriz');
  const detail = matrixEditor ? 'Editor de matriz' : standard && /^\d+\.\d+\.\d+$/.test(standard)
    ? 'Estándar ' + standard
    : Object.hasOwn(sectionNames, section) ? sectionNames[section] : '';
  const leaf = location.pathname.split('/').pop() || '';
  const page = detail || (location.pathname === '/app/sst' ? 'Ciclo anual' : inSst && Object.hasOwn(sections, leaf) ? sections[leaf] :
    location.pathname === '/app' ? 'Inicio' : currentItem?.label || 'Mi espacio');
  useEffect(() => {
    const previous = document.title;
    document.title = [page, inSst && /^20\d\d$/.test(year) ? year : '', 'OPTIMUS'].filter(Boolean).join(' · ');
    return () => { document.title = previous; };
  }, [page, inSst, year]);

  const workspaceLabel = location.pathname === '/app' ? 'Panel de la empresa' : isEmployeeView ? 'Mi espacio' :
    moduleClass === 'workspace--sst' ? 'Seguridad y salud en el trabajo' :
    moduleClass === 'workspace--compliance' ? 'Cumplimiento y convivencia' :
    moduleClass === 'workspace--nm' ? 'Nómina y turnos' :
    moduleClass === 'workspace--shared' ? 'Administración' :
    moduleClass === 'workspace--jr' ? 'Gestión jurídica' : 'Talento humano';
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

  return (
    <div className="app-shell app-shell--enterprise">
      <a className="skip-link" href="#workspace-content">Saltar al contenido</a>
      <AppHeader surface="tenant" companyName={companyName} tools={(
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
              IA
            </span>
            <span className="sst-assistant-launcher__copy">
              <strong>Asistente SST</strong>
            </span>
          </button>
        )} />
      {navigation.some(group => group.id === 'sst') && hasPermission('sst.read') && (
        <SafetyNav year={year} settings={canReadSettings} />
      )}
      <div
        className={`workspace ${moduleClass}${
          sidebarVisible ? '' : ' workspace--sidebar-hidden'
        }${location.pathname === '/app' ? ' workspace--dashboard' : ''}${location.pathname === '/app/colaboradores' ? ' workspace--directory' : ''}${focusedDelivery ? ' workspace--focused' : ''}`}
      >
        {!focusedDelivery && (
        <div className="workspace-mobile-bar">
          <span>{workspaceLabel}</span>
          <button
            type="button"
            className="button button--ghost button--small"
            aria-expanded={mobileMenuOpen}
            aria-controls="workspace-navigation"
            onClick={() => {
              setSidebarVisible(true);
              setMobileMenuOpen((open) => !open);
            }}
          >
            {mobileMenuOpen ? 'Cerrar menú' : 'Menú de módulos'}
          </button>
        </div>
        )}
        {sidebarVisible && !focusedDelivery && (
        <aside
          id="workspace-navigation"
          className={`workspace-sidebar${mobileMenuOpen ? ' workspace-sidebar--mobile-open' : ''}`}
        >
          <div className="workspace-company">
            <div className="workspace-company__identity">
              <span className="workspace-company__avatar" aria-hidden="true">{companyName.charAt(0)}</span>
              <div className="workspace-company__copy">
                <span className="eyebrow">Espacio de trabajo</span>
                <strong>{companyName}</strong>
                {slug && <span className="workspace-slug">/{slug}</span>}
              </div>
            </div>
            <button
              type="button"
              className="workspace-sidebar-hide"
              onClick={() => setSidebarVisible(false)}
              aria-label="Ocultar panel de empresa"
              title="Ocultar panel"
            >
              «
            </button>
          </div>

          <label className="workspace-nav-search">
            <span className="sr-only">Buscar módulo</span>
            <input
              type="search"
              className="input"
              placeholder="Buscar módulo…"
              value={navSearch}
              onChange={(event) => setNavSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setNavSearch('');
              }}
            />
          </label>
          <div className="workspace-nav-tools">
            <span className="workspace-nav-tools-label">Módulos</span>
            <button
              type="button"
              className="workspace-nav-toggle-all"
              disabled={Boolean(searchTerm)}
              onClick={() =>
                setCollapsedGroups(
                  allCollapsed ? [] : navigation.map((group) => group.id),
                )
              }
            >
              {allCollapsed ? 'Mostrar todo' : 'Ocultar todo'}
            </button>
          </div>

          <nav className="workspace-nav" aria-label="Navegación de la empresa">
            {visibleNavigation.length === 0 && (
              <p className="workspace-search-empty" role="status">
                No hay módulos con ese nombre.
              </p>
            )}
            {visibleNavigation.map((group) => {
              const collapsed = !searchTerm && collapsedGroups.includes(group.id);
              return (
                <div
                  key={group.id}
                  className={`workspace-group workspace-group--${group.id}${collapsed ? ' workspace-group--collapsed' : ''}`}
                >
                  <button
                    type="button"
                    className="workspace-group-label workspace-group-toggle"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!collapsed}
                    aria-controls={`nav-group-${group.id}`}
                  >
                    <span><SstDomainIcon name={NAVIGATION_ICONS[group.id]} size={17} />{group.label}</span>
                    <span className="workspace-group-chevron" aria-hidden="true">
                      {collapsed ? '▸' : '▾'}
                    </span>
                  </button>
                  <div
                    id={`nav-group-${group.id}`}
                    className="workspace-group-items"
                    hidden={collapsed}
                  >
                    {group.items.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to.startsWith('/app/sst?seccion=') && /^20\d\d$/.test(year)
                          ? item.to + '&year=' + year
                          : item.to === '/app/sst' && /^20\d\d$/.test(year) ? item.to + '?year=' + year : item.to}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setNavSearch('');
                        }}
                        aria-current={currentItem === item ? 'page' : undefined}
                        className={currentItem === item ? 'workspace-link workspace-link--active' : 'workspace-link'}
                      >
                        {item.label}
                      </Link>
                    ))}
                    {group.items.length === 0 && group.emptyLabel && (
                      <span className="workspace-group-empty">
                        {group.emptyLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </nav>

          <NotificationsPanel />

          <div className="workspace-meta">
            {context?.billing_status && (
              <span className={badgeClass(context.billing_status)}>
                {billingStatusLabels[context.billing_status] ??
                  context.billing_status}
              </span>
            )}
            {context?.read_only && (
              <span className="badge badge--read-only">Solo lectura</span>
            )}
            {context?.tenant_wide && (
              <span className="badge badge--none">Alcance de empresa</span>
            )}
          </div>
        </aside>
        )}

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
            <Link to="/app" className="path-home" aria-label="Ir al inicio">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 10 12 3 21 10V21H15V14H9V21H3Z"/></svg>
            </Link>
            {location.pathname !== '/app' && <>
              <span aria-hidden="true">›</span>
              {inSst && hasPermission('sst.read') ? <Link to={'/app/sst?seccion=ciclo' + (/^20\d\d$/.test(year) ? '&year=' + year : '')}>SG-SST</Link> : <span>{workspaceLabel}</span>}
            </>}
            {matrixEditor && <><span aria-hidden="true">›</span><Link to="/app/sst/riesgos?seccion=matrices">Matrices flexibles</Link></>}
            {standard && <><span aria-hidden="true">›</span><Link to={'/app/sst?seccion=mapa' + (/^20\d\d$/.test(year) ? '&year=' + year : '')}>Estándares</Link></>}
            <span aria-hidden="true">›</span>
            <strong aria-current="page">{page}</strong>
            {inSst && /^20\d\d$/.test(year) && <span className="path-year">Vigencia {year}</span>}
          </nav>
          )}
          {!sidebarVisible && !focusedDelivery && (
            <button
              type="button"
              className="workspace-sidebar-show button button--ghost button--small"
              onClick={() => setSidebarVisible(true)}
            >
              Mostrar menú
            </button>
          )}
          {showStandardContext && standardContext && (
            <div className="standard-context-banner" role="status">
              <span>
                Estás justificando el estándar{' '}
                <strong>{standardContext}</strong>.
              </span>
              <div className="row-actions">
                <Link
                  to={`/app/sst?seccion=estandares&estandar=${standardContext}&tab=registro`}
                  className="button button--ghost button--small"
                >
                  Volver al estándar
                </Link>
                <Link
                  to="/app/sst?seccion=mapa"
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
            <Outlet />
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
