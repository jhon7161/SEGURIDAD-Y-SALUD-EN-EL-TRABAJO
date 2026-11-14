import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';

interface SstNavItem {
  to: string;
  label: string;
  end?: boolean;
}

interface SstDomain {
  id: string;
  label: string;
  detailTo: string;
  items: SstNavItem[];
}

export function TenantSstLayout() {
  const context = useAppSelector((state) => state.auth.context);
  const location = useLocation();
  const permissions = context?.permissions ?? [];

  useEffect(() => {
    if (!location.hash) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash]);
  const canReadSst = permissions.includes('sst.read');
  const canManageSst = permissions.includes('sst.manage');
  const canReadEmployees = permissions.includes('employee.read');
  const hasEmployee = Boolean(context?.employee_id);
  const canSeeCommittees = canReadSst || canReadEmployees || hasEmployee;

  const domains: SstDomain[] = [
    {
      id: 'direccion',
      label: 'Dirección',
      detailTo: '/app/sst/dominios/direction',
      items: [
        ...(canReadSst
          ? [
              {
                to: '/app/sst',
                label: 'Tablero SST',
                end: true,
              },
              {
                to: '/app/sst/cumplimiento/estandares/1.1.1?tab=registro',
                label: 'Responsable SST',
              },
            ]
          : []),
        {
          to: '/app/sst/direccion/politica',
          label: 'Política SST',
        },
        ...(canReadSst
          ? [
              {
                to: '/app/sst/direccion/actividad-economica',
                label: 'Actividad económica',
              },
            ]
          : []),
      ],
    },
    ...(canReadSst
      ? [
          {
            id: 'riesgos',
            label: 'Riesgos y controles',
            detailTo: '/app/sst/dominios/risks',
            items: [
              { to: '/app/sst/riesgos', label: 'Matriz GTC 45' },
              {
                to: '/app/sst/riesgos/matrices',
                label: 'Matrices flexibles',
              },
              {
                to: '/app/sst/riesgos/higiene',
                label: 'Higiene ocupacional',
              },
            ],
          },
        ]
      : []),
    ...(canManageSst || canSeeCommittees
      ? [
          {
            id: 'personas',
            label: 'Personas y cultura',
            detailTo: '/app/sst/dominios/people',
            items: [
              ...(canManageSst
                ? [
                    {
                      to: '/app/sst/personas/induccion',
                      label: 'Inducción y reinducción',
                    },
                  ]
                : []),
              ...(canSeeCommittees
                ? [
                    {
                      to: '/app/sst/personas/comites',
                      label: 'Comités y elecciones',
                    },
                  ]
                : []),
            ],
          },
        ]
      : []),
    ...(canReadEmployees || canReadSst
      ? [
          {
            id: 'salud',
            label: 'Salud ocupacional',
            detailTo: '/app/sst/dominios/health',
            items: [
              ...(canReadEmployees
                ? [
                    {
                      to: '/app/sst/salud/sociodemografico',
                      label: 'Perfil sociodemográfico',
                    },
                  ]
                : []),
              ...(canReadSst
                ? [
                    {
                      to: '/app/sst/salud/profesiograma',
                      label: 'Profesiograma',
                    },
                    { to: '/app/sst/salud/emo', label: 'Exámenes EMO' },
                    {
                      to: '/app/sst/cumplimiento/mediciones',
                      label: 'Indicadores 3.3',
                    },
                    {
                      to: '/app/sst/salud/sve',
                      label: 'SVE · Vigilancia epidemiológica',
                    },
                    {
                      to: '/app/sst/salud/reubicaciones',
                      label: 'Reubicación laboral',
                    },
                  ]
                : []),
            ],
          },
        ]
      : []),
    ...(canReadSst
      ? [
          {
            id: 'operacion',
            label: 'Operación',
            detailTo: '/app/sst/dominios/operations',
            items: [
              { to: '/app/sst/operacion/epp', label: 'EPP e inventario' },
              {
                to: '/app/sst/operacion/entrega-epp',
                label: 'Entrega de EPP',
              },
              {
                to: '/app/sst/cumplimiento/estandares/4.2.4?tab=registro',
                label: 'Equipos e inspecciones',
              },
            ],
          },
          {
            id: 'emergencias',
            label: 'Emergencias',
            detailTo: '/app/sst/dominios/emergency',
            items: [
              {
                to: '/app/sst/emergencias',
                label: 'Plan de emergencias',
              },
            ],
          },
          {
            id: 'cumplimiento',
            label: 'Cumplimiento',
            detailTo: '/app/sst/dominios/compliance',
            items: [
              {
                to: '/app/sst/cumplimiento/mapa',
                label: 'Mapa PHVA',
              },
              {
                to: '/app/sst/cumplimiento/auditoria',
                label: 'Auditoría Ministerio',
              },
            ],
          },
          {
            id: 'mejora',
            label: 'Mejora',
            detailTo: '/app/sst/dominios/improvement',
            items: [{ to: '/app/sst/mejora', label: 'Planes y mejora' }],
          },
        ]
      : []),
  ];

  const detailToFor = (domain: SstDomain) =>
    canReadSst ? domain.detailTo : domain.items[0]?.to ?? domain.detailTo;
  const activeDomain =
    domains.find(
      (domain) =>
        location.pathname === detailToFor(domain) ||
        domain.items.some((item) => {
          const pathname = item.to.split('?')[0];
          return item.end
            ? location.pathname === pathname
            : location.pathname.startsWith(pathname);
        }),
    ) ?? domains[0];

  return (
    <div className="sst-workspace">
      <nav className="sst-domain-tabs" aria-label="Dominios del SG-SST">
        {domains.map((domain) => {
          const first = domain.items[0];
          const active = activeDomain?.id === domain.id;
          return (
            <NavLink
              key={domain.id}
              to={detailToFor(domain)}
              end={!canReadSst ? first?.end : false}
              className={`sst-domain-tab${
                active ? ' sst-domain-tab--active' : ''
              }`}
            >
              {domain.label}
            </NavLink>
          );
        })}
      </nav>

      {activeDomain &&
        location.pathname !== '/app/sst' &&
        (canReadSst || activeDomain.items.length > 1) && (
          <nav
            className="sst-subnav"
            aria-label={`Secciones de ${activeDomain.label}`}
          >
            {canReadSst ? (
              <>
                <Link
                  to={activeDomain.detailTo}
                  className={`sst-subnav__link${
                    location.pathname === activeDomain.detailTo &&
                    (!location.hash || location.hash.startsWith('#grupo-'))
                      ? ' sst-subnav__link--active'
                      : ''
                  }`}
                >
                  Estándares del dominio
                </Link>
                <Link
                  to={`${activeDomain.detailTo}#herramientas`}
                  className={`sst-subnav__link${
                    location.pathname === activeDomain.detailTo &&
                    location.hash === '#herramientas'
                      ? ' sst-subnav__link--active'
                      : ''
                  }`}
                >
                  Herramientas del dominio
                </Link>
              </>
            ) : (
              activeDomain.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `sst-subnav__link${isActive ? ' sst-subnav__link--active' : ''}`
                  }
                >
                  {item.label}
                </NavLink>
              ))
            )}
          </nav>
        )}

      <div className="sst-workspace__content">
        <Outlet />
      </div>
    </div>
  );
}
