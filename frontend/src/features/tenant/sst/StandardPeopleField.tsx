import { useEffect, useMemo, useState } from 'react';
import {
  useGetEmployeesQuery,
  type SstStandardField,
  type TenantEmployee,
} from '../../api/tenantApi';

interface StandardPeopleFieldProps {
  field: SstStandardField;
  value: unknown;
  disabled: boolean;
  onChange: (value: string) => void;
}

function parseEntries(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  return value
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function employeeLine(employee: TenantEmployee): string {
  const name = `${employee.first_name} ${employee.last_name ?? ''}`.trim();
  return `${name} — ${employee.position_name ?? 'Sin cargo'} (${employee.document_number})`;
}

export function StandardPeopleField({
  field,
  value,
  disabled,
  onChange,
}: StandardPeopleFieldProps) {
  const { data } = useGetEmployeesQuery({});
  const [entries, setEntries] = useState<string[]>(() => parseEntries(value));
  const [search, setSearch] = useState('');
  const [manual, setManual] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setEntries(parseEntries(value));
  }, [value]);

  const employees = data?.items ?? [];
  const activeEmployees = useMemo(
    () =>
      employees.filter(
        (employee) => employee.employment_status === 'active',
      ),
    [employees],
  );

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (term.length < 2) return [];
    return activeEmployees
      .filter((employee) => {
        const name = `${employee.first_name} ${employee.last_name ?? ''}`.toLowerCase();
        return (
          name.includes(term) ||
          employee.document_number.toLowerCase().includes(term) ||
          (employee.position_name ?? '').toLowerCase().includes(term) ||
          (employee.area_name ?? '').toLowerCase().includes(term)
        );
      })
      .filter(
        (employee) =>
          !entries.some((entry) =>
            entry.includes(`(${employee.document_number})`),
          ),
      )
      .slice(0, 8);
  }, [activeEmployees, entries, search]);

  function updateEntries(next: string[]) {
    setEntries(next);
    onChange(next.join('\n'));
  }

  function addEmployee(employee: TenantEmployee) {
    const line = employeeLine(employee);
    if (entries.includes(line)) return;
    updateEntries([...entries, line]);
    setSearch('');
    setFocused(false);
  }

  function addManual() {
    const text = manual.trim();
    if (!text) return;
    if (!entries.includes(text)) {
      updateEntries([...entries, text]);
    }
    setManual('');
  }

  function removeEntry(index: number) {
    updateEntries(entries.filter((_, current) => current !== index));
  }

  return (
    <div className="field standard-people-field">
      <span>
        {field.label}
        {field.required && <span aria-hidden="true"> *</span>}
      </span>
      <p className="standard-people-field__hint">
        Busca por nombre, documento, cargo o área. También puedes escribir un
        nombre externo o un detalle adicional.
      </p>

      {entries.length > 0 ? (
        <ul className="standard-people-list" aria-label="Personas agregadas">
          {entries.map((entry, index) => (
            <li key={`${entry}-${index}`}>
              <span>{entry}</span>
              {!disabled && (
                <button
                  type="button"
                  className="standard-people-list__remove"
                  onClick={() => removeEntry(index)}
                  aria-label={`Quitar ${entry}`}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="standard-people-field__empty">
          Aún no hay personas agregadas.
        </p>
      )}

      {!disabled && (
        <>
          <div className="standard-people-field__search">
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() =>
                window.setTimeout(() => setFocused(false), 150)
              }
              placeholder="Buscar colaborador por nombre o documento…"
              aria-label={`Buscar colaborador para ${field.label}`}
              aria-expanded={focused && search.trim().length >= 2}
              aria-controls={`people-results-${field.key}`}
            />
          </div>
          {focused && search.trim().length >= 2 && (
            <div
              id={`people-results-${field.key}`}
              className="standard-people-results"
              role="listbox"
              aria-label="Resultados de colaboradores"
            >
              {matches.length === 0 ? (
                <p className="table-secondary">
                  No se encontraron colaboradores activos.
                </p>
              ) : (
                matches.map((employee) => (
                  <button
                    key={employee.id}
                    type="button"
                    className="standard-people-result"
                    role="option"
                    aria-selected={false}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addEmployee(employee)}
                  >
                    <strong>
                      {employee.first_name} {employee.last_name ?? ''}
                    </strong>
                    <span>
                      {employee.document_number} ·{' '}
                      {employee.position_name ?? 'Sin cargo'} ·{' '}
                      {employee.area_name ?? 'Sin área'}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="standard-people-field__manual">
            <input
              className="input"
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addManual();
                }
              }}
              placeholder="Escribir un nombre externo o detalle adicional"
              aria-label={`Agregar texto manual a ${field.label}`}
            />
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={addManual}
            >
              Agregar
            </button>
          </div>
        </>
      )}
    </div>
  );
}
