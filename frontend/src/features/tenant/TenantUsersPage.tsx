import { useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { generatePassword } from '../../lib/password';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateTenantUserMutation,
  useGetRolesQuery,
  useGetTenantSitesQuery,
  useGetTenantUsersQuery,
  useSetTenantUserPasswordMutation,
  useGetEmployeesQuery,
  type TenantRole,
} from '../api/tenantApi';

interface CreateState {
  email: string;
  full_name: string;
  password: string;
  role_id: string;
  site_id: string;
  employee_id: string;
}

const emptyCreate: CreateState = {
  email: '',
  full_name: '',
  password: '',
  role_id: '',
  site_id: '',
  employee_id: '',
};

interface ResetState {
  membershipId: string;
  email: string;
  password: string;
}

const EMPTY_LIST: never[] = [];

export function TenantUsersPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError, refetch } = useGetTenantUsersQuery();
  const { data: roles } = useGetRolesQuery();
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const [createUser, { isLoading: creating }] = useCreateTenantUserMutation();
  const [setPassword, { isLoading: changing }] = useSetTenantUserPasswordMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateState>(emptyCreate);
  const [createError, setCreateError] = useState<string | null>(null);
  const [reset, setReset] = useState<ResetState | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [showAll, setShowAll] = useState(false);

  const users = data?.items ?? EMPTY_LIST;
  const roleList = (roles ?? []).filter(
    (role) =>
      ![
        'company_admin',
        'national_hr_manager',
        'national_sst_coordinator',
        'auditor',
      ].includes(role.code),
  );
  const sites = sitesData?.items ?? [];
  const employees = (employeesData?.items ?? []).filter(
    (e) => !e.user_id && !e.has_auth_user,
  );
  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !term ||
        user.full_name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term) ||
        (user.document_number ?? '').toLowerCase().includes(term);
      const siteId =
        user.employee_site_id ??
        user.roles.find((role) => role.site_id)?.site_id ??
        '';
      return matchesSearch && (!siteFilter || siteId === siteFilter);
    });
  }, [users, search, siteFilter]);
  const visibleUsers = showAll ? filteredUsers : filteredUsers.slice(0, 10);
  const selectedRole = roleList.find((role) => role.id === form.role_id);
  const needsSite = selectedRole?.scope === 'site';

  const canCreate =
    Boolean(
      (context?.roles ?? []).includes('company_admin') ||
        context?.platform_admin,
    ) &&
    (context?.permissions.includes('membership.create') ?? false) &&
    !context?.read_only;
  const canUpdate = (context?.permissions.includes('membership.update') ?? false) && !context?.read_only;

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.password.length < 8) {
      setCreateError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setCreateError(null);
    try {
      await createUser({
        email: form.email,
        full_name: form.full_name,
        password: form.password,
        role_id: form.role_id,
        site_id: needsSite ? form.site_id || null : null,
        employee_id: form.employee_id || null,
      }).unwrap();
      setForm(emptyCreate);
      setCreateOpen(false);
    } catch (error) {
      setCreateError(queryErrorMessage(error, 'No se pudo crear el usuario.'));
    }
  }

  async function handleReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reset) return;
    if (reset.password.length < 8) {
      setResetError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setResetError(null);
    try {
      await setPassword({
        membershipId: reset.membershipId,
        password: reset.password,
      }).unwrap();
      setReset(null);
    } catch (error) {
      setResetError(queryErrorMessage(error, 'No se pudo cambiar la contraseña.'));
    }
  }

  return (
    <section className="panel panel--module" aria-labelledby="users-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">Acceso · Compartido</span>
          <h2 id="users-title">Usuarios de la empresa</h2>
          <p>
            Crea cuentas para el personal (supervisores, jefes de área, etc.)
            con la contraseña que definas. Los roles reservados al
            superadministrador se gestionan desde la plataforma.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary button--small"
          onClick={() => setCreateOpen(true)}
          disabled={!canCreate}
        >
          Nuevo usuario
        </button>
      </div>

      {isError && (
        <Alert tone="error">
          No se pudieron cargar los usuarios.
          <button type="button" className="button button--ghost button--small" onClick={() => void refetch()}>
            Reintentar
          </button>
        </Alert>
      )}

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar usuario</span>
            <input
              className="input"
              placeholder="Nombre, correo o número de documento"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <span className="toolbar-summary">
            <strong>{filteredUsers.length}</strong> usuarios
            {!showAll && filteredUsers.length > 10
              ? ' · mostrando 10'
              : ''}
          </span>
          {filteredUsers.length > 10 && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Mostrar solo 10'
                : `Ver todos (${filteredUsers.length})`}
            </button>
          )}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Documento</th>
              <th scope="col">Correo</th>
              <th scope="col">Sede</th>
              <th scope="col">Roles</th>
              <th scope="col">Estado</th>
              <th scope="col" className="table-actions">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="table-loading">
                  Cargando usuarios…
                </td>
              </tr>
            ) : visibleUsers.length === 0 ? (
              <tr>
                <td colSpan={7} className="table-empty">
                  {users.length === 0
                    ? 'Aún no hay usuarios creados.'
                    : 'No hay usuarios que coincidan con el filtro.'}
                </td>
              </tr>
            ) : (
              visibleUsers.map((user) => (
                <tr key={user.membership_id}>
                  <td>{user.full_name}</td>
                  <td>{user.document_number ?? '—'}</td>
                  <td>{user.email}</td>
                  <td>{user.employee_site_name ?? '—'}</td>
                  <td>
                    {user.roles.map((role) => role.name).join(', ') || '—'}
                  </td>
                  <td>{user.status}</td>
                  <td className="table-actions">
                    {canUpdate && user.user_id && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          setReset({
                            membershipId: user.membership_id,
                            email: user.email,
                            password: '',
                          })
                        }
                      >
                        Cambiar contraseña
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={createOpen}
        title="Nuevo usuario"
        eyebrow="Alta de usuario"
        onClose={() => setCreateOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreate}>
          {createError && <Alert tone="error">{createError}</Alert>}
          <div className="form-grid form-grid--two">
            <label className="field field--span-2">
              <span>Colaborador vinculado (pasó por selección)</span>
              <select
                className="input"
                value={form.employee_id}
                onChange={(event) => {
                  const emp = employees.find((e) => e.id === event.target.value);
                  setForm({
                    ...form,
                    employee_id: event.target.value,
                    full_name: emp
                      ? `${emp.first_name} ${emp.last_name ?? ''}`.trim()
                      : form.full_name,
                    email: emp?.email ?? form.email,
                  });
                }}
              >
                <option value="">Sin colaborador (solo acceso)</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.first_name} {emp.last_name ?? ''} — {emp.email ?? 'sin correo'}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Nombre completo</span>
              <input
                className="input"
                value={form.full_name}
                onChange={(event) =>
                  setForm({ ...form, full_name: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Correo</span>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Rol</span>
              <select
                className="input"
                value={form.role_id}
                onChange={(event) =>
                  setForm({ ...form, role_id: event.target.value, site_id: '' })
                }
                required
              >
                <option value="">Selecciona…</option>
                {roleList.map((role: TenantRole) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </label>
            {needsSite && (
              <label className="field">
                <span>Sede</span>
                <select
                  className="input"
                  value={form.site_id}
                  onChange={(event) =>
                    setForm({ ...form, site_id: event.target.value })
                  }
                  required
                >
                  <option value="">Selecciona…</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>Contraseña inicial</span>
              <span className="form-inline-actions">
                <input
                  className="input"
                  type="text"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) =>
                    setForm({ ...form, password: event.target.value })
                  }
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() =>
                    setForm({ ...form, password: generatePassword() })
                  }
                >
                  Generar
                </button>
              </span>
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={creating}
            >
              {creating ? 'Creando…' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView
        open={Boolean(reset)}
        title="Cambiar contraseña"
        eyebrow={reset?.email}
        onClose={() => setReset(null)}
      >
        <form className="form-section" onSubmit={handleReset}>
          {resetError && <Alert tone="error">{resetError}</Alert>}
          <label className="field">
            <span>Nueva contraseña</span>
            <span className="form-inline-actions">
              <input
                className="input"
                type="text"
                autoComplete="new-password"
                value={reset?.password ?? ''}
                onChange={(event) =>
                  setReset(
                    reset
                      ? { ...reset, password: event.target.value }
                      : null,
                  )
                }
                required
                minLength={8}
              />
              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setReset(
                    reset ? { ...reset, password: generatePassword() } : null,
                  )
                }
              >
                Generar
              </button>
            </span>
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setReset(null)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={changing}
            >
              {changing ? 'Guardando…' : 'Cambiar contraseña'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
