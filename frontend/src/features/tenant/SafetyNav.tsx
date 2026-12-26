import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { SstDomainIcon } from './sst/SstDomainIcon';
import type { SstDomainIconName } from './sst/sstDomains';
import {
  destination,
  type Area,
  type Section,
  type Destination,
} from './navigation';

const icons: Record<string, SstDomainIconName> = {
  'SG-SST': 'risks',
  'Talento Humano': 'people',
  Nómina: 'improvement',
  Jurídica: 'compliance',
  'Medicina laboral': 'health',
  'Gestión de riesgos': 'risks',
  Comités: 'people',
  PHVA: 'compliance',
  Emergencias: 'risks',
  Indicadores: 'improvement',
  Planificación: 'direction',
  'Dirección SST': 'direction',
  Auditorías: 'compliance',
  'Mejora continua': 'improvement',
  Capacitación: 'people',
  Trabajadores: 'people',
  Selección: 'people',
  'Eventos laborales': 'health',
  'Seguridad industrial': 'risks',
  Contratos: 'compliance',
};
const symbols: Record<string, string> = {
  Inicio: 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',
  'Gestión legal': 'M12 3v18M7 21h10M4 6h16M5 6l-3 9h6L5 6M19 6l-3 9h6l-3-9',
  Jurídica: 'M12 3v18M7 21h10M4 6h16M5 6l-3 9h6L5 6M19 6l-3 9h6l-3-9',
  Comunicación: 'M3 10v5h5l12 5V4L8 10H3Zm4 6 2 5',
  Nómina: 'M3 6h18v13H3zM3 9h18M6 15h4m5 0h3',
  Indicadores: 'M3 21v-7h4v7z M10 21V9h4v12z M17 21V3h4v18z',
  Planificación: 'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18M8 15h1m5 0h1',
  'Gestión de riesgos': 'M12 3 2 21h20ZM12 10v4m0 3v.3',
  Capacitación: 'M2 9l10-5 10 5-10 5ZM6 12v5q6 5 12 0v-5m3-2v7',
  Auditorías: 'M8 5H4v16h16V5h-4M9 3h6v4H9ZM8 14l3 3 5-6',
  'Seguridad industrial': 'M3 17a9 9 0 0118 0M10 12V5h4v7M2 17h20v3H2Z',
  Emergencias: 'M5 18v-5a7 7 0 0114 0v5M3 18h18v3H3zM12 1v2M2 4l2 2m18-2-2 2',
  PHVA: 'M4 11a8 8 0 0114-5l2 2m0-5v5h-5M20 13a8 8 0 01-14 5l-2-2m0 5v-5h5',
  Turnos: 'M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 6v6l4 2',
};
export function NavIcon({ name }: { name: string }) {
  if (Object.hasOwn(symbols, name))
    return (
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={symbols[name]} />
      </svg>
    );
  return <SstDomainIcon name={icons[name] ?? 'operations'} size={20} />;
}
export function ModuleSelector({
  onSelect,
  areas,
  active,
  year,
}: {
  onSelect: () => void;
  areas: Area[];
  active?: Area;
  year: string;
}) {
  return (
    <nav aria-label="Módulos principales" className="suite-modules">
      {areas.map((area) => (
        <Link
          key={area.label}
          onClick={onSelect}
          to={destination(area.sections[0].items[0].to, year)}
          aria-current={area === active ? 'true' : undefined}
        >
          <NavIcon name={area.label} />
          {area.label}
        </Link>
      ))}
    </nav>
  );
}
export function SafetyNav({
  section,
  item,
  year,
  target,
  toggle,
  open,
}: {
  section?: Section;
  item?: Destination;
  year: string;
  target: (node: HTMLDivElement | null) => void;
  toggle: () => void;
  open: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const reveal = () => {
      const el =
        node.querySelector<HTMLElement>(
          '.suite-slot :is([aria-current],[aria-pressed=true],[aria-selected=true],.button--primary)',
        ) ?? node.querySelector<HTMLElement>('[aria-current]');
      if (!el) return;
      const a = el.getBoundingClientRect(),
        b = node.getBoundingClientRect();
      if (a.right > b.right || a.left < b.left)
        node.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
    };
    const observer = new MutationObserver(reveal);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'aria-current',
        'aria-pressed',
        'aria-selected',
        'class',
      ],
    });
    reveal();
    return () => observer.disconnect();
  }, [item]);
  return (
    <div className="suite-top">
      <button
        type="button"
        className="suite-toggle"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="workspace-navigation"
        aria-label={open ? 'Contraer componentes' : 'Ver componentes'}
      >
        ☰
      </button>
      <div className="suite-strip" ref={row}>
        {section && (
          <nav
            className="suite-links"
            aria-label={'Opciones de ' + section.label}
          >
            {section.items.map((link) => (
              <Link
                key={link.to}
                to={destination(link.to, year)}
                aria-current={link === item ? 'page' : undefined}
              >
                <NavIcon name={section.label} />
                {link.label}
              </Link>
            ))}
          </nav>
        )}
        <div ref={target} className="suite-slot" />
      </div>
    </div>
  );
}
