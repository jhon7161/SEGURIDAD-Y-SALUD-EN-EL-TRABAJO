import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useCreateEmployeeAccountMutation,
  useGetEmployeesQuery,
  useGetTenantSitesQuery,
  useResetEmployeePasswordMutation,
  type TenantEmployee,
} from '../api/tenantApi';
import { EmployeeFormDialog } from './EmployeeFormDialog';
import { EmployeeProfileView } from './EmployeeProfileView';
import { EmployeeTerminationDialog } from './EmployeeTerminationDialog';
import { EmployeeRehireDialog } from './EmployeeRehireDialog';
import { generatePassword } from '../../lib/password';
import {
  badgeClass,
  documentTypeLabels,
  employmentStatusLabels,
} from './labels';

interface PasswordDialogState {
  employee: TenantEmployee;
  kind: 'create' | 'reset';
  password: string;
}

export function TenantEmployeesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedProfileId = searchParams.get('colaborador');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [attentionFilter, setAttentionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const tableRef = useRef<HTMLDivElement>(null);

  function goToPage(nextPage: number) {
    setPage(nextPage);
    if (tableRef.current) tableRef.current.scrollTop = 0;
  }

  const { currentData: data, isFetching, isError, error, refetch } = useGetEmployeesQuery({
    search: search || undefined,
    site_id: siteFilter || undefined,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const [createEmployeeAccount, { isLoading: creatingAccount }] =
    useCreateEmployeeAccountMutation();
  const [resetEmployeePassword, { isLoading: resettingPassword }] =
    useResetEmployeePasswordMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<TenantEmployee | null>(
    null,
  );
  const [profileEmployee, setProfileEmployee] = useState<TenantEmployee | null>(
    null,
  );
  const [terminatingEmployee, setTerminatingEmployee] =
    useState<TenantEmployee | null>(null);
  const [rehiringEmployee, setRehiringEmployee] =
    useState<TenantEmployee | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [passwordDialog, setPasswordDialog] =
    useState<PasswordDialogState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const permissions = context?.permissions ?? [];
  const readOnly = Boolean(context?.read_only);
  const canCreate = permissions.includes('employee.create') && !readOnly;
  const canManageAccounts = permissions.includes('membership.create') && !readOnly;
  const canEditEmployee = permissions.includes('employee.update') && !readOnly;
  const canTerminate =
    permissions.includes('employee.terminate') && !readOnly;
  const canRehire = permissions.includes('hiring.manage') && !readOnly;
  const canManageDocuments =
    permissions.includes('document.create') && !readOnly;

  const employees = useMemo(() => data?.items ?? [], [data?.items]);
  useEffect(() => {
    if (!requestedProfileId) return;
    const match = employees.find((employee) => employee.id === requestedProfileId);
    if (match) setProfileEmployee(match);
  }, [requestedProfileId, employees]);

  function closeProfile() {
    setProfileEmployee(null);
    if (requestedProfileId) {
      const next = new URLSearchParams(searchParams);
      next.delete('colaborador');
      setSearchParams(next, { replace: true });
    }
  }

  const filteredEmployees = useMemo(() => employees
    .filter((employee) =>
      (!statusFilter || employee.employment_status === statusFilter) &&
      (attentionFilter === 'all' ||
        (attentionFilter === 'documents' && employee.pending_requirements > 0) ||
        (attentionFilter === 'profile' && !employee.job_profile_id) ||
        (attentionFilter === 'access' && !employee.user_id && !employee.has_auth_user)),
    )
    .sort((a, b) => {
      if (sortBy === 'pending') return b.pending_requirements - a.pending_requirements;
      if (sortBy === 'site') return a.site_name.localeCompare(b.site_name, 'es');
      const names = `${a.first_name} ${a.last_name ?? ''}`.localeCompare(
        `${b.first_name} ${b.last_name ?? ''}`, 'es', { sensitivity: 'base' },
      );
      return sortBy === 'name-desc' ? -names : names;
    }), [employees, statusFilter, attentionFilter, sortBy]);
  const pageCount = Math.max(1, Math.ceil(filteredEmployees.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const visibleEmployees = filteredEmployees.slice(pageStart, pageStart + pageSize);
  const hasFilters = Boolean(search || siteFilter || statusFilter || attentionFilter !== 'all');

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setSiteFilter('');
    setStatusFilter('');
    setAttentionFilter('all');
    goToPage(1);
  }
  const sites = sitesData?.items ?? [];
  const withProfile = employees.filter(
    (employee) => employee.job_profile_id,
  ).length;
  const pendingDocuments = employees.reduce(
    (total, employee) => total + employee.pending_requirements,
    0,
  );

  function openCreate() {
    setEditingEmployee(null);
    setFormOpen(true);
  }

  function openEdit(employee: TenantEmployee) {
    setEditingEmployee(employee);
    setFormOpen(true);
  }

  function openPasswordDialog(employee: TenantEmployee, kind: 'create' | 'reset') {
    setActionError(null);
    setPasswordDialog({
      employee,
      kind,
      password: '',
    });
  }

  async function handleCreateAccount() {
    if (!passwordDialog) return;
    const { employee, password } = passwordDialog;
    if (password.length < 8) {
      setActionError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setActionError(null);
    try {
      const result = await createEmployeeAccount({
        id: employee.id,
        password,
      }).unwrap();
      setPasswordDialog(null);
      setSuccessMessage(
        `Cuenta creada para ${result.email}. Comparte la contraseña que definiste.`,
      );
    } catch (accountError) {
      setActionError(
        queryErrorMessage(
          accountError,
          'No se pudo crear la cuenta del colaborador.',
        ),
      );
    }
  }

  async function handleResetPassword() {
    if (!passwordDialog) return;
    const { employee, password } = passwordDialog;
    if (password.length < 8) {
      setActionError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setActionError(null);
    try {
      await resetEmployeePassword({
        id: employee.id,
        password,
      }).unwrap();
      setPasswordDialog(null);
      setSuccessMessage(
        `Contraseña actualizada para ${employee.email}.`,
      );
    } catch (resetError) {
      setActionError(
        queryErrorMessage(
          resetError,
          'No se pudo restablecer la contraseña del colaborador.',
        ),
      );
    }
  }

  return (
    <>
      <div className="page-heading page-heading--row">
        <div>
          <span className="module-chip">TH · Personal</span>
          <h1>Equipo de trabajo</h1>
          <p>Gestiona colaboradores, documentos y perfiles desde un solo lugar.</p>
        </div>
        {canCreate && (
          <button
            type="button"
            className="button button--primary"
            onClick={openCreate}
          >
            Nuevo colaborador
          </button>
        )}
      </div>

      {actionError && (
        <p className="alert alert--error" role="alert">
          {actionError}
        </p>
      )}

      {isError && (
        <p className="alert alert--error" role="alert">
          {queryErrorMessage(
            error,
            'No se pudo cargar la lista de colaboradores. Verifica tu conexión e inténtalo de nuevo.',
          )}
        </p>
      )}

      <section className="stats-grid employees-summary" aria-label="Resumen de colaboradores">
        <article className="stat-card">
          <span className="stat-label">Colaboradores</span>
          <strong className="stat-value">{data ? data.total.toLocaleString('es-CO') : '—'}</strong>
          <span className="stat-hint">{search || siteFilter ? 'Según búsqueda y sede' : 'Registrados en tu alcance'}</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Con perfil de cargo</span>
          <strong className="stat-value">{data ? withProfile.toLocaleString('es-CO') : '—'}</strong>
          <span className="stat-hint">
            {data ? `${employees.length - withProfile} sin perfil · según búsqueda y sede` : 'Pendiente de consulta'}
          </span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Documentos pendientes</span>
          <strong className="stat-value">{data ? pendingDocuments.toLocaleString('es-CO') : '—'}</strong>
          <span className="stat-hint">Por cargar · según búsqueda y sede</span>
        </article>
      </section>

      <section className="panel employees-directory" aria-labelledby="employees-title" aria-busy={isFetching}>
        <div className="panel-header panel-header--stack">
          <div>
            <h2 id="employees-title">Directorio de colaboradores</h2>
            <p>Filtra por sede, estado o pendientes. Abre el perfil para consultar el detalle.</p>
          </div>

          <div className="toolbar employees-toolbar">
            <form
              className="toolbar-search"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
                goToPage(1);
              }}
            >
              <input
                className="input"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Buscar por nombre, documento o correo"
                aria-label="Buscar colaboradores"
              />
              <button
                type="submit"
                className="button button--ghost button--small"
              >
                Buscar
              </button>
              {(search || searchInput) && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    goToPage(1);
                  }}
                >
                  Limpiar
                </button>
              )}
            </form>

            <select
              className="input select toolbar-select"
              value={siteFilter}
              onChange={(event) => {
                setSiteFilter(event.target.value);
                goToPage(1);
              }}
              aria-label="Filtrar por sede"
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
            <select
              className="input select toolbar-select"
              aria-label="Filtrar por estado laboral"
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value); goToPage(1); }}
            >
              <option value="">Todos los estados</option>
              {Object.entries(employmentStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="employees-controls">
            <div className="employees-views" role="group" aria-label="Priorizar colaboradores">
              {[
                ['all', 'Todos'], ['documents', 'Con pendientes'],
                ['profile', 'Sin perfil'], ['access', 'Sin acceso'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={attentionFilter === value}
                  onClick={() => { setAttentionFilter(value); goToPage(1); }}
                >{label}</button>
              ))}
            </div>
            <label className="employees-sort">
              <span>Ordenar</span>
              <select className="input select" aria-label="Ordenar colaboradores" value={sortBy} onChange={(event) => {
                setSortBy(event.target.value); goToPage(1);
              }}>
                <option value="name">Nombre A–Z</option>
                <option value="name-desc">Nombre Z–A</option>
                <option value="pending">Más pendientes</option>
                <option value="site">Sede</option>
              </select>
            </label>
            {hasFilters && <button type="button" className="button button--ghost button--small" onClick={clearFilters}>Quitar filtros</button>}
          </div>
        </div>

        {isFetching ? (
          <div className="table-loading" role="status">
            <span className="spinner" aria-hidden="true" />
            Actualizando directorio…
          </div>
        ) : isError ? (
          <div className="empty-state">
            <h3>No pudimos consultar el directorio</h3>
            <p>Tus filtros se conservan. Intenta cargar la información de nuevo.</p>
            <button type="button" className="button button--primary" onClick={() => void refetch()}>Reintentar</button>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ◉
            </span>
            <h3>
              {hasFilters
                ? 'No encontramos colaboradores con esos filtros'
                : 'Aún no hay colaboradores'}
            </h3>
            <p>
              {hasFilters
                ? 'Prueba otro nombre, sede o estado; también puedes quitar los filtros.'
                : 'Registra a la primera persona que ingresó a la empresa para asignarle su perfil de cargo.'}
            </p>
            {hasFilters && <button type="button" className="button button--ghost" onClick={clearFilters}>Quitar filtros</button>}
            {canCreate && !hasFilters && (
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                Registrar colaborador
              </button>
            )}
          </div>
        ) : (
          <div ref={tableRef} className="table-wrap employees-table-scroll" tabIndex={0} role="region" aria-label="Listado de colaboradores, desplazamiento horizontal disponible">
            <table className="data-table data-table--employees record-list">
              <caption className="sr-only">Colaboradores de la empresa</caption>
              <thead>
                <tr>
                  <th scope="col">Colaborador</th>
                  <th scope="col">Sede</th>
                  <th scope="col">Perfil / pendientes</th>
                  <th scope="col">Estado / cuenta</th>
                  <th scope="col" className="table-actions">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleEmployees.map((employee) => {
                  const displayName = `${employee.first_name} ${
                    employee.last_name ?? ''
                  }`.trim();
                  return (
                    <tr key={employee.id}>
                      <td data-label="Colaborador">
                        <div className="employee-identity">
                          <span className="employee-initials" aria-hidden="true">{employee.first_name[0]}{employee.last_name?.[0]}</span>
                          <div>
                            <button type="button" className="employee-name" onClick={() => setProfileEmployee(employee)}>{displayName}</button>
                            <div className="table-secondary" title={documentTypeLabels[employee.document_type]}>
                              {employee.document_type} {employee.document_number}
                            </div>
                          </div>
                        </div>
                        <details className="employee-contact">
                          <summary>Contacto</summary>
                          <span>{employee.email ?? 'Sin correo'}</span>
                          <span>{employee.phone ?? 'Sin teléfono'}</span>
                        </details>
                      </td>
                      <td data-label="Sede">{employee.site_name}</td>
                      <td data-label="Perfil y pendientes">
                        {employee.job_profile_name ? (
                          <>
                            <div className="table-primary">
                              {employee.job_profile_name}
                            </div>
                            {employee.coordinator_name && (
                              <div className="table-secondary">
                                Coordina: {employee.coordinator_name}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="badge badge--pending">
                            Sin perfil
                          </span>
                        )}
                        <div className="table-secondary" style={{ marginTop: 4 }}>
                          Pendientes:{' '}
                          {employee.pending_requirements > 0 ? (
                            <span className="badge badge--pending">
                              {employee.pending_requirements}
                            </span>
                          ) : (
                            <span className="badge badge--approved">0</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Estado y cuenta">
                        <span
                          className={badgeClass(employee.employment_status)}
                        >
                          {employmentStatusLabels[employee.employment_status] ??
                            employee.employment_status}
                        </span>
                        <div style={{ marginTop: 4 }}>
                          {employee.user_id ? (
                            <span
                              className={
                                employee.membership_status === 'active'
                                  ? 'badge badge--approved'
                                  : employee.membership_status === 'suspended'
                                    ? 'badge badge--on-leave'
                                    : 'badge badge--pending'
                              }
                            >
                              {employee.membership_status === 'active'
                                ? 'Cuenta activa'
                                : employee.membership_status === 'suspended'
                                  ? 'Cuenta suspendida'
                                  : 'Cuenta inactiva'}
                            </span>
                          ) : employee.has_auth_user ? (
                            <span className="badge badge--on-leave">
                              Usuario creado
                            </span>
                          ) : (
                            <span className="badge badge--pending">
                              Sin acceso
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Acciones" className="table-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => setProfileEmployee(employee)}
                          >
                            Perfil
                          </button>
                          {(canEditEmployee ||
                            (canTerminate && employee.employment_status !== 'terminated') ||
                            (canRehire && employee.employment_status === 'terminated') ||
                            (canManageAccounts && !employee.user_id && !employee.has_auth_user && employee.employment_status !== 'terminated')) && (
                          <details className="employee-actions">
                            <summary aria-label={`Gestionar a ${displayName}`}>Gestionar</summary>
                            <div className="employee-actions__list">
                          {canEditEmployee && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEdit(employee)}
                            >
                              Editar
                            </button>
                          )}
                          {canTerminate &&
                            employee.employment_status !== 'terminated' && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => setTerminatingEmployee(employee)}
                              >
                                Egresar
                              </button>
                            )}
                          {canRehire &&
                            employee.employment_status === 'terminated' && (
                              <button
                                type="button"
                                className="button button--primary button--small"
                                onClick={() => setRehiringEmployee(employee)}
                              >
                                Reingresar
                              </button>
                            )}
                          {canManageAccounts &&
                            !employee.user_id &&
                            !employee.has_auth_user &&
                            employee.employment_status !== 'terminated' && (
                              <button
                                type="button"
                                className="button button--primary button--small"
                                onClick={() =>
                                  openPasswordDialog(employee, 'create')
                                }
                                disabled={creatingAccount || !employee.email}
                                title={
                                  employee.email
                                    ? 'Crea el usuario con la contraseña que definas'
                                    : 'Registra el correo del colaborador antes de crear su cuenta'
                                }
                              >
                                Crear cuenta
                              </button>
                            )}
                          {canEditEmployee &&
                            employee.user_id &&
                            employee.employment_status !== 'terminated' && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() =>
                                  openPasswordDialog(employee, 'reset')
                                }
                                disabled={resettingPassword}
                              >
                                Restablecer contraseña
                              </button>
                            )}
                            </div>
                          </details>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!isFetching && !isError && filteredEmployees.length > 0 && (
          <nav className="directory-pagination" aria-label="Paginación de colaboradores">
            <span role="status">
              <strong>{pageStart + 1}–{Math.min(pageStart + pageSize, filteredEmployees.length)}</strong>
              {' '}de {filteredEmployees.length.toLocaleString('es-CO')} colaboradores
            </span>
            <label>
              <span>Por página</span>
              <select className="input select" value={pageSize} onChange={(event) => {
                setPageSize(Number(event.target.value)); goToPage(1);
              }}>
                {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <div className="directory-pagination__buttons">
              <button type="button" className="button button--ghost button--small" aria-label="Primera página" disabled={currentPage === 1} onClick={() => goToPage(1)}>«</button>
              <button type="button" className="button button--ghost button--small" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>Anterior</button>
              <span>{currentPage} / {pageCount}</span>
              <button type="button" className="button button--ghost button--small" disabled={currentPage === pageCount} onClick={() => goToPage(currentPage + 1)}>Siguiente</button>
              <button type="button" className="button button--ghost button--small" aria-label="Última página" disabled={currentPage === pageCount} onClick={() => goToPage(pageCount)}>»</button>
            </div>
          </nav>
        )}
      </section>

      <EmployeeFormDialog
        open={formOpen}
        employee={editingEmployee}
        onClose={() => setFormOpen(false)}
        onSaved={() => setActionError(null)}
      />

      <EmployeeTerminationDialog
        open={Boolean(terminatingEmployee)}
        employee={terminatingEmployee}
        onClose={() => setTerminatingEmployee(null)}
        onSuccess={(message) => {
          setTerminatingEmployee(null);
          setSuccessMessage(message);
          setActionError(null);
        }}
      />

      <EmployeeRehireDialog
        open={Boolean(rehiringEmployee)}
        employee={rehiringEmployee}
        onClose={() => setRehiringEmployee(null)}
        onSuccess={(message) => {
          setRehiringEmployee(null);
          setSuccessMessage(message);
          setActionError(null);
        }}
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}

      <FullScreenView
        open={Boolean(passwordDialog)}
        title={
          passwordDialog?.kind === 'create'
            ? 'Crear cuenta del colaborador'
            : 'Restablecer contraseña'
        }
        eyebrow={
          passwordDialog
            ? `${passwordDialog.employee.first_name} ${passwordDialog.employee.last_name ?? ''}`.trim()
            : undefined
        }
        onClose={() => setPasswordDialog(null)}
      >
        {passwordDialog && (
          <form
            className="form-section"
            onSubmit={(event) => {
              event.preventDefault();
              if (passwordDialog.kind === 'create') {
                void handleCreateAccount();
              } else {
                void handleResetPassword();
              }
            }}
          >
            <label className="field">
              <span>Contraseña</span>
              <span className="form-inline-actions">
                <input
                  className="input"
                  type="text"
                  autoComplete="new-password"
                  value={passwordDialog.password}
                  onChange={(event) =>
                    setPasswordDialog({
                      ...passwordDialog,
                      password: event.target.value,
                    })
                  }
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() =>
                    setPasswordDialog({
                      ...passwordDialog,
                      password: generatePassword(),
                    })
                  }
                >
                  Generar
                </button>
              </span>
            </label>
            <p className="form-note">
              Esta contraseña se compartirá con el colaborador una sola vez.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setPasswordDialog(null)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={
                  (passwordDialog.kind === 'create'
                    ? creatingAccount
                    : resettingPassword) ||
                  passwordDialog.password.length < 8
                }
              >
                {passwordDialog.kind === 'create'
                  ? creatingAccount
                    ? 'Creando…'
                    : 'Crear cuenta'
                  : resettingPassword
                    ? 'Guardando…'
                    : 'Restablecer contraseña'}
              </button>
            </div>
          </form>
        )}
      </FullScreenView>

      <FullScreenView
        open={Boolean(profileEmployee) || Boolean(requestedProfileId)}
        title="Perfil del colaborador"
        eyebrow={
          profileEmployee
            ? `${profileEmployee.first_name} ${profileEmployee.last_name ?? ''}`.trim()
            : undefined
        }
        wide
        onClose={closeProfile}
      >
        {(profileEmployee || requestedProfileId) && (
          <EmployeeProfileView
            employeeId={profileEmployee?.id ?? requestedProfileId ?? ''}
            onBack={closeProfile}
          />
        )}
        {!canManageDocuments && (
          <p className="form-note">
            Tienes acceso de solo lectura a los documentos. Para cargar o
            reemplazar archivos se requiere el permiso de gestión documental.
          </p>
        )}
      </FullScreenView>
    </>
  );
}
