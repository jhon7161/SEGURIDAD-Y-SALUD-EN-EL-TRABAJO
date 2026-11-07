import { useMemo, useState } from 'react';
import {
  useGetTenantUsersQuery,
  type TenantUser,
} from '../api/tenantApi';

interface TenantUserSearchPickerProps {
  selected: TenantUser | null;
  onSelect: (user: TenantUser | null) => void;
  disabled?: boolean;
}

export function TenantUserSearchPicker({
  selected,
  onSelect,
  disabled = false,
}: TenantUserSearchPickerProps) {
  const { data } = useGetTenantUsersQuery();
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const term = search.trim().toLowerCase();

  const matches = useMemo(() => {
    if (term.length < 2) return [];
    return (data?.items ?? [])
      .filter((user) => user.user_id)
      .filter(
        (user) =>
          user.full_name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term),
      )
      .slice(0, 8);
  }, [data?.items, term]);

  return (
    <div className="field standard-employee-search">
      <span>Usuario del sistema</span>
      {selected ? (
        <div className="standard-employee-selected">
          <div>
            <strong>{selected.full_name}</strong>
            <span>{selected.email}</span>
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
        <p className="table-secondary">Sin usuario seleccionado.</p>
      ) : (
        <div className="standard-employee-search__control">
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            placeholder="Buscar por nombre o correo…"
            aria-label="Buscar usuario por nombre o correo"
            aria-expanded={focused && term.length >= 2}
            aria-controls="tenant-user-search-results"
          />
          {focused && term.length >= 2 && (
            <div
              id="tenant-user-search-results"
              className="standard-employee-results"
              role="listbox"
              aria-label="Resultados de usuarios"
            >
              {matches.length === 0 ? (
                <p className="table-secondary">
                  No se encontraron usuarios con ese nombre o correo.
                </p>
              ) : (
                matches.map((user) => (
                  <button
                    key={user.membership_id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="standard-employee-result"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onSelect(user);
                      setSearch('');
                      setFocused(false);
                    }}
                  >
                    <strong>{user.full_name}</strong>
                    <span>{user.email}</span>
                  </button>
                ))
              )}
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
