import { useMemo, useState } from 'react';
import {
  useGetEmployeesQuery,
  useGetTenantUsersQuery,
} from '../../api/tenantApi';
import { employeeOptionFromTenant } from './EmployeeSearchPicker';

export interface ResponsibleOption {
  kind: 'user' | 'employee';
  id: string;
  name: string;
  detail: string;
}

interface StandardResponsiblePickerProps {
  selected: ResponsibleOption | null;
  onSelect: (option: ResponsibleOption | null) => void;
  disabled?: boolean;
  hint?: string;
}

export function StandardResponsiblePicker({
  selected,
  onSelect,
  disabled = false,
  hint,
}: StandardResponsiblePickerProps) {
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const term = search.trim().toLowerCase();
  const { data: usersData } = useGetTenantUsersQuery();
  const { data: employeesData, isFetching: searchingEmployees } =
    useGetEmployeesQuery(
      { search: search.trim() },
      { skip: term.length < 2 },
    );

  const matches = useMemo(() => {
    if (term.length < 2) return [] as ResponsibleOption[];
    const users = (usersData?.items ?? [])
      .filter((user) => user.user_id)
      .filter(
        (user) =>
          user.full_name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term),
      )
      .slice(0, 4)
      .map<ResponsibleOption>((user) => ({
        kind: 'user',
        id: user.user_id!,
        name: user.full_name,
        detail: `Usuario · ${user.email}`,
      }));
    const employees = (employeesData?.items ?? [])
      .filter(
        (employee) =>
          employee.employment_status !== 'terminated' &&
          employee.employment_status !== 'inactive',
      )
      .slice(0, 4)
      .map<ResponsibleOption>((employee) => {
        const option = employeeOptionFromTenant(employee);
        return {
          kind: 'employee',
          id: employee.id,
          name: option.full_name,
          detail: `Colaborador · ${option.document_number} · ${
            option.position_name ?? 'Sin cargo'
          }`,
        };
      });
    const seen = new Set<string>();
    return [...employees, ...users].filter((option) => {
      const key = `${option.kind}:${option.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [employeesData?.items, term, usersData?.items]);

  return (
    <div className="field standard-employee-search">
      <span>Responsable del estándar</span>
      <p className="standard-people-field__hint">
        {hint ??
          (selected
            ? 'Responsable asignado. Usa Cambiar si otra persona o área es la responsable.'
            : 'Selecciona un usuario del sistema o un colaborador. No se escribe un nombre manual: queda vinculado a la persona registrada.')}
      </p>
      {selected ? (
        <div className="standard-employee-selected">
          <div>
            <strong>{selected.name}</strong>
            <span>{selected.detail}</span>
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
        <p className="table-secondary">Sin responsable asignado.</p>
      ) : (
        <div className="standard-employee-search__control">
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            placeholder="Buscar usuario o colaborador por nombre o cédula…"
            aria-label="Buscar responsable por nombre, correo o cédula"
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={focused && term.length >= 2}
            aria-controls="standard-responsible-results"
          />
          {focused && term.length === 1 && (
            <span className="table-secondary">
              Escribe al menos 2 caracteres para buscar.
            </span>
          )}
          {focused && term.length >= 2 && (
            <div
              id="standard-responsible-results"
              className="standard-employee-results"
              role="listbox"
              aria-label="Resultados de responsables"
            >
              {searchingEmployees && (
                <p className="table-secondary">Buscando colaboradores…</p>
              )}
              {!searchingEmployees && matches.length === 0 && (
                <p className="table-secondary">
                  No se encontraron usuarios o colaboradores con ese criterio.
                </p>
              )}
              {matches.map((option) => (
                <button
                  key={`${option.kind}:${option.id}`}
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
                  <strong>{option.name}</strong>
                  <span>{option.detail}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
