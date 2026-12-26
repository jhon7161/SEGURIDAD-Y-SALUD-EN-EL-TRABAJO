import { Link, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';

const links = [
  ['Inicio', '/app', '#bac9ff', 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10'],
  [
    'Indicadores',
    '/app/sst?seccion=mediciones',
    '#cf8aff',
    'M3 21v-7h4v7z M10 21V9h4v12z M17 21V3h4v18z',
  ],
  [
    'Planeación',
    '/app/sst?seccion=diseno',
    '#a3beff',
    'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18M8 15h1m5 0h1',
  ],
  [
    'Gestión del riesgo',
    '/app/sst/riesgos',
    '#ffcb35',
    'M12 3 2 21h20ZM12 10v4m0 3v.3',
  ],
  [
    'Medicina del trabajo',
    '/app/sst/salud',
    '#ff609e',
    'M12 21 4 13C-2 6 6 0 12 7c6-7 14-1 8 6ZM3 12h5l2-3 3 6 2-3h6',
  ],
  [
    'Capacitación',
    '/app/sst?seccion=estandares&estandar=1.2.1&tab=registro',
    '#17e5ff',
    'M2 9l10-5 10 5-10 5ZM6 12v5q6 5 12 0v-5m3-2v7',
  ],
  [
    'Inspecciones',
    '/app/sst/inspecciones',
    '#bbcafe',
    'M8 5H4v16h16V5h-4M9 3h6v4H9ZM8 14l3 3 5-6',
  ],
  [
    'Accidentes e incidentes',
    '/app/sst/eventos',
    '#ffaf34',
    'M3 17a9 9 0 0118 0M10 12V5h4v7M2 17h20v3H2Z',
  ],
  [
    'Cumplimiento',
    '/app/sst?seccion=mapa',
    '#32e99d',
    'M21 12a9 9 0 11-18 0 9 9 0 1118 0M8 12l3 3 5-6',
  ],
  [
    'Reportes',
    '/app/sst?seccion=auditoria',
    '#c4a6ff',
    'M5 3h10l4 4v14H5ZM9 17v-3m3 3v-7m3 7v-5',
  ],
  [
    'Configuración',
    '/app/configuracion',
    '#bac9ff',
    'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z',
  ],
] as const;

export function SafetyNav({
  year,
  settings,
}: {
  year: string;
  settings: boolean;
}) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = nav.current;
    const active = bar?.querySelector<HTMLElement>('[aria-current]');
    if (bar && active)
      bar.scrollLeft =
        active.offsetLeft - (bar.clientWidth - active.clientWidth) / 2;
  }, [pathname, search]);
  return (
    <nav ref={nav} className="safety-nav" aria-label="Accesos rápidos SG-SST">
      {links.map(([label, url, color, path]) => {
        if (!settings && url === '/app/configuracion') return null;
        const [base, query] = url.split('?');
        const active =
          (pathname === base ||
            (!query && base !== '/app' && pathname.startsWith(base + '/'))) &&
          Array.from(new URLSearchParams(query)).every(
            ([key, value]) => key === 'tab' || params.get(key) === value,
          );
        const to =
          url +
          (base.startsWith('/app/sst') && /^20\d\d$/.test(year)
            ? (query ? '&' : '?') + 'year=' + year
            : '');
        return (
          <Link key={url} to={to} aria-current={active ? 'page' : undefined}>
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke={color}
              strokeWidth="1.85"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
