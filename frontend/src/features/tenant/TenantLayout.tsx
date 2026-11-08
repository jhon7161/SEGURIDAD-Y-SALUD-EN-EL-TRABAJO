import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { AppHeader } from '../../components/AppHeader';
import { useGetTenantSettingsQuery } from '../api/tenantApi';
import { badgeClass, billingStatusLabels } from './labels';
import { NotificationsPanel } from './NotificationsPanel';

export function TenantLayout() {
  const location = useLocation();
  const standardContext = new URLSearchParams(location.search).get('standard');
  const showStandardContext =
    Boolean(standardContext) &&
    !location.pathname.startsWith('/app/sst/estandares') &&
    !location.pathname.startsWith('/app/sst/gestion');
  const context = useAppSelector((state) => state.auth.context);
  const moduleClass = ['/app/emo', '/app/reubicaciones', '/app/higiene', '/app/sst', '/app/comites'].some(
    (path) => location.pathname.startsWith(path),
  )
    ? 'workspace--sst'
    : location.pathname.startsWith('/app/turnos')
      ? 'workspace--nm'
      : location.pathname.startsWith('/app/juridica')
        ? 'workspace--jr'
        : ['/app/usuarios', '/app/roles', '/app/configuracion', '/app/sedes'].some((path) =>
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
  const canSeeSociodemographic = hasPermission('employee.read');
  const canSeeStability =
    hasPermission('employee.read') || hasPermission('sst.manage');
  const canSeeSizes =
    hasPermission('employee.read') || hasPermission('sst.read');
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
                    to: '/app/mi-induccion',
                    label: 'Mi inducción',
                    end: false,
                  },
                  {
                    to: '/app/politica-sst',
                    label: 'Política SST',
                    end: false,
                  },
                  {
                    to: '/app/comites',
                    label: 'Comités y elecciones',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeProfiles && !hasEmployee
              ? [
                  {
                    to: '/app/perfiles',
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
              { to: '/app/sst/auditoria', label: 'Panel de auditoría' },
              {
                to: '/app/sst/estandares',
                label: 'Estándares y evidencias',
                end: false,
              },
              {
                to: '/app/sst/autoevaluacion',
                label: 'Autoevaluación',
                end: false,
              },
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
                    label: 'Requisiciones y vacantes',
                    end: false,
                  },
                  {
                    to: '/app/reclutamiento/entrevistas',
                    label: 'Entrevistas',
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
            ...(canSeeEmployees || canReviewRequests
              ? [
                  {
                    to: '/app/equipo/historial',
                    label: 'Historial del equipo',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeStability
              ? [
                  {
                    to: '/app/estabilidad-laboral',
                    label: 'Estabilidad laboral',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeSizes
              ? [
                  {
                    to: '/app/tallas',
                    label: 'Tallas y dotación',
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
            ...(hasPermission('area.read')
              ? [
                  {
                    to: '/app/th/estructura',
                    label: 'Cargos y estructura',
                    end: false,
                  },
                ]
              : []),
            ...(canSeeProfiles
              ? [
                  {
                    to: '/app/perfiles',
                    label: 'Perfiles de cargo',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'analytics',
          label: 'Indicadores',
          items: [
            ...(hasPermission('recruitment.read')
              ? [
                  {
                    to: '/app/reclutamiento/metricas',
                    label: 'Métricas de selección',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_direction',
          label: 'SST · Dirección',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  { to: '/app/sst', label: 'Tablero SST', end: true },
                  {
                    to: '/app/politica-sst',
                    label: 'Política SST',
                    end: false,
                  },
                  {
                    to: '/app/sst/actividad-economica',
                    label: 'Actividad económica',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_risks',
          label: 'SST · Riesgos y controles',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/riesgos',
                    label: 'Matriz GTC 45',
                    end: false,
                  },
                  {
                    to: '/app/sst/matrices',
                    label: 'Matrices flexibles',
                    end: false,
                  },
                  {
                    to: '/app/higiene',
                    label: 'Higiene ocupacional',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_people',
          label: 'SST · Personas y cultura',
          items: [
            ...(hasPermission('sst.manage')
              ? [
                  {
                    to: '/app/sst/induccion',
                    label: 'Inducción y reinducción',
                    end: false,
                  },
                ]
              : []),
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/comites',
                    label: 'Comités y elecciones',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_health',
          label: 'SST · Salud ocupacional',
          items: [
            ...(canSeeSociodemographic
              ? [
                  {
                    to: '/app/perfil-sociodemografico',
                    label: 'Perfil sociodemográfico',
                    end: false,
                  },
                ]
              : []),
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/profesiograma',
                    label: 'Profesiograma',
                    end: false,
                  },
                  { to: '/app/emo', label: 'Exámenes EMO', end: false },
                  {
                    to: '/app/reubicaciones',
                    label: 'Reubicación laboral',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_operations',
          label: 'SST · Operación y contratistas',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/epp',
                    label: 'EPP e inventario',
                    end: false,
                  },
                  {
                    to: '/app/sst/entrega-epp',
                    label: 'Entrega de EPP',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_emergency',
          label: 'SST · Emergencias',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/emergencias',
                    label: 'Plan de emergencias',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_compliance',
          label: 'SST · Cumplimiento y auditoría',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/autoevaluacion',
                    label: 'Autoevaluación',
                    end: false,
                  },
                  {
                    to: '/app/sst/estandares',
                    label: 'Estándares y responsabilidades 0312',
                    end: false,
                  },
                  {
                    to: '/app/sst/auditoria',
                    label: 'Auditoría Ministerio',
                    end: false,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'sst_improvement',
          label: 'SST · Mejora',
          items: [
            ...(hasPermission('sst.read')
              ? [
                  {
                    to: '/app/sst/gestion',
                    label: 'Planes y mejora',
                    end: false,
                  },
                ]
              : []),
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
            ...(isCompanyAdmin && canSeeSites
              ? [
                  {
                    to: '/app/sedes',
                    label: 'Sedes y áreas',
                    end: false,
                  },
                ]
              : []),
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

  return (
    <div className="app-shell">
      <AppHeader surface="tenant" />
      <div className={`workspace ${moduleClass}`}>
        <aside className="workspace-sidebar">
          <div className="workspace-company">
            <span className="eyebrow">Empresa</span>
            <strong>{companyName}</strong>
            {slug && <span className="workspace-slug">/{slug}</span>}
          </div>

          <div className="workspace-nav-tools">
            <span className="workspace-nav-tools-label">Módulos</span>
            <button
              type="button"
              className="workspace-nav-toggle-all"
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
            {navigation.map((group) => {
              const collapsed = collapsedGroups.includes(group.id);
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
                    <span>{group.label}</span>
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
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          `workspace-link${isActive ? ' workspace-link--active' : ''}`
                        }
                      >
                        {item.label}
                      </NavLink>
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

        <main className="workspace-main">
          {showStandardContext && standardContext && (
            <div className="standard-context-banner" role="status">
              <span>
                Estás justificando el estándar{' '}
                <strong>{standardContext}</strong>.
              </span>
              <div className="row-actions">
                <Link
                  to={`/app/sst/estandares?standard=${standardContext}`}
                  className="button button--ghost button--small"
                >
                  Volver al estándar
                </Link>
                <Link
                  to={`/app/sst/autoevaluacion?standard=${standardContext}`}
                  className="button button--ghost button--small"
                >
                  Autoevaluación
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}
