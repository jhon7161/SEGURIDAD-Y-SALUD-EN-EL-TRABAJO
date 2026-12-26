import { Subnav } from './Subnav';
import {
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useEffect, useRef, type ReactNode } from 'react';

export interface ModuleTabItem<T extends string = string> {
  id: T;
  label: string;
  hint?: string;
  icon?: ReactNode;
}

export function ModuleTabs<T extends string>({
  label,
  items,
  active,
  onChange,
  param = 'seccion',
}: {
  label: string;
  items: ReadonlyArray<ModuleTabItem<T>>;
  active: T;
  onChange: (id: T) => void;
  param?: string;
}) {
  const strip = useRef<HTMLElement>(null);
  // Keep deep links visible in narrow layouts without moving the whole page.
  useEffect(() => {
    const nav = strip.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const box = current.getBoundingClientRect();
    const frame = nav.getBoundingClientRect();
    if (box.right > frame.right || box.left < frame.left) {
      nav.scrollLeft += box.left - frame.left - (frame.width - box.width) / 2;
    }
  }, [active, items.length]);
  if (items.length <= 1) return null;
  return (
    <Subnav>
      <nav
        ref={strip}
        className="module-tabs"
        aria-label={label}
        data-param={param}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`module-tab${active === item.id ? ' module-tab--active' : ''}`}
            aria-current={active === item.id ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            {item.icon}
            <span className="module-tab__copy">
              <strong>{item.label}</strong>
              {item.hint && <small>{item.hint}</small>}
            </span>
          </button>
        ))}
      </nav>
    </Subnav>
  );
}

export function useModuleTab<T extends string>(
  items: ReadonlyArray<ModuleTabItem<T>>,
  fallback: T,
  param = 'seccion',
): [T, (id: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(param);
  const active = items.some((item) => item.id === raw) ? (raw as T) : fallback;
  function setActive(id: T) {
    const next = new URLSearchParams(searchParams);
    next.set(param, id);
    setSearchParams(next, { replace: true });
  }
  return [active, setActive];
}

export function ModuleTabsShell({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`module-tabs-shell${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  );
}

/**
 * Redirección de compatibilidad para URLs antiguas con parámetro de ruta
 * (por ejemplo /app/colaboradores/:id → /app/colaboradores?colaborador=:id).
 * Conserva los parámetros de búsqueda y el hash originales.
 */
export function LegacyParamRedirect({
  to,
  routeParam,
  queryParam,
  section,
  paramName = 'seccion',
  extra,
}: {
  to: string;
  routeParam: string;
  queryParam?: string;
  section?: string;
  paramName?: string;
  extra?: Record<string, string | null | undefined>;
}) {
  const routeParams = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  if (section) params.set(paramName, section);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value === null || value === undefined) params.delete(key);
      else params.set(key, value);
    }
  }
  const routeValue = routeParams[routeParam];
  if (routeValue) params.set(queryParam ?? routeParam, routeValue);
  const query = params.toString();
  return (
    <Navigate to={`${to}${query ? `?${query}` : ''}${location.hash}`} replace />
  );
}

/**
 * Redirección de compatibilidad para URLs antiguas. Conserva los parámetros
 * de búsqueda y el hash, y añade la sección canónica si se indica.
 */
export function LegacyRedirect({
  to,
  section,
  param = 'seccion',
  extra,
  hash,
}: {
  to: string;
  section?: string;
  param?: string;
  extra?: Record<string, string | null | undefined>;
  hash?: string;
}) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  if (section) params.set(param, section);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value === null || value === undefined) params.delete(key);
      else params.set(key, value);
    }
  }
  const query = params.toString();
  const targetHash = location.hash || hash || '';
  return (
    <Navigate to={`${to}${query ? `?${query}` : ''}${targetHash}`} replace />
  );
}
