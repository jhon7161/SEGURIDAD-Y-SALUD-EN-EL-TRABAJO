import type { ReactNode } from 'react';
import { useCallback } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import { availableYears } from './complianceUi';

export function useComplianceYear(
  fallback: () => number,
): [number, (year: number) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = Number(searchParams.get('year'));
  const year =
    Number.isInteger(raw) && raw >= 2020 && raw <= 2100
      ? raw
      : fallback();
  const changeYear = useCallback(
    (nextYear: number) => {
      const next = new URLSearchParams(searchParams);
      next.set('year', String(nextYear));
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  return [year, changeYear];
}

export function ComplianceYearSelect({
  year,
  onChange,
  id = 'compliance-year',
}: {
  year: number;
  onChange: (year: number) => void;
  id?: string;
}) {
  return (
    <label className="field field--compact compliance-year-select">
      <span>Vigencia</span>
      <select
        id={id}
        className="input input--compact"
        value={year}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {availableYears(year).map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ComplianceNav() {
  return (
    <nav className="compliance-tabs" aria-label="Secciones de cumplimiento anual">
      <NavLink
        to="/app/cumplimiento"
        end
        className={({ isActive }) =>
          `compliance-tab${isActive ? ' compliance-tab--active' : ''}`
        }
      >
        Tablero
      </NavLink>
      <NavLink
        to="/app/cumplimiento/calendario"
        className={({ isActive }) =>
          `compliance-tab${isActive ? ' compliance-tab--active' : ''}`
        }
      >
        Calendario
      </NavLink>
      <NavLink
        to="/app/cumplimiento/cierre"
        className={({ isActive }) =>
          `compliance-tab${isActive ? ' compliance-tab--active' : ''}`
        }
      >
        Cierre anual
      </NavLink>
    </nav>
  );
}

export function CompliancePageHeader({
  title,
  description,
  eyebrow = 'Cumplimiento anual',
  year,
  onYearChange,
  actions,
  showNav = true,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  year?: number;
  onYearChange?: (year: number) => void;
  actions?: ReactNode;
  showNav?: boolean;
}) {
  return (
    <>
      <header className="page-heading page-heading--row compliance-heading">
        <div>
          <span className="module-chip">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="row-actions compliance-heading__actions">
          {actions}
          {year !== undefined && onYearChange && (
            <ComplianceYearSelect year={year} onChange={onYearChange} />
          )}
        </div>
      </header>
      {showNav && <ComplianceNav />}
    </>
  );
}
