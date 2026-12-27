import { useState } from 'react';
import {
  useGetEmployeesQuery,
  type TenantEmployee,
} from '../../api/tenantApi';

export interface EmployeeOption {
  id: string;
  full_name: string;
  document_number: string;
  position_id: string | null;
  position_name: string | null;
  area_id: string | null;
  area_name: string | null;
  site_name: string | null;
}

export function employeeOptionFromTenant(
  employee: TenantEmployee,
): EmployeeOption {
  return {
    id: employee.id,
    full_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
    document_number: employee.document_number,
    position_id: employee.position_id,
    position_name: employee.position_name,
    area_id: employee.area_id,
    area_name: employee.area_name,
    site_name: employee.site_name,
  };
}

interface EmployeeSearchPickerProps {
  selected: EmployeeOption | null;
  onSelect: (employee: EmployeeOption | null) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  includeOnLeave?: boolean;
}

export function EmployeeSearchPicker({
  selected,
  onSelect,
  disabled = false,
  label = 'Colaborador',
  placeholder = 'Buscar por nombre o cédula…',
  includeOnLeave = false,
}: EmployeeSearchPickerProps) {
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const term = search.trim();
  const { data, isFetching } = useGetEmployeesQuery(
    { search: term },
    { skip: term.length < 2 },
  );
  const results = (data?.items ?? [])
    .filter(
      (employee) =>
        employee.employment_status === 'active' ||
        (includeOnLeave && employee.employment_status === 'on_leave'),
    )
    .slice(0, 8);

  return (
    <div className="field standard-employee-search">
      <span>{label}</span>
      {selected ? (
        <div className="standard-employee-selected">
          <div>
            <strong>{selected.full_name}</strong>
            <span>
              {selected.document_number} ·{' '}
              {selected.position_name ?? 'Sin cargo'} ·{' '}
              {selected.area_name ?? 'Sin área'}
            </span>
          </div>
          {!disabled && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => onSelect(null)}
            >
              Cambiar
            </button>
          )}
        </div>
      ) : disabled ? (
        <p className="table-secondary">Sin colaborador seleccionado.</p>
      ) : (
        <div className="standard-employee-search__control">
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            placeholder={placeholder}
            aria-label={`Buscar ${label.toLowerCase()} por nombre o cédula`}
            aria-expanded={focused && term.length >= 2}
            aria-controls="employee-search-results"
          />
          {focused && term.length >= 2 && (
            <div
              id="employee-search-results"
              className="standard-employee-results"
              role="listbox"
              aria-label="Resultados de colaboradores"
            >
              {isFetching && (
                <p className="table-secondary">Buscando colaboradores…</p>
              )}
              {!isFetching && results.length === 0 && (
                <p className="table-secondary">
                  No se encontraron colaboradores activos.
                </p>
              )}
              {results.map((employee) => {
                const option = employeeOptionFromTenant(employee);
                return (
                  <button
                    key={employee.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="standard-employee-result"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onSelect(option);
                      setSearch('');
                      setFocused(false);
                    }}
                  >
                    <strong>{option.full_name}</strong>
                    <span>
                      {option.document_number} ·{' '}
                      {option.position_name ?? 'Sin cargo'} ·{' '}
                      {option.area_name ?? 'Sin área'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {focused && term.length === 1 && (
            <span className="table-secondary">
              Escribe al menos 2 caracteres para buscar.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
