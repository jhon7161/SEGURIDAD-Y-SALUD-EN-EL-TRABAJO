import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Modal } from '../../components/Modal';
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
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isError, error } = useGetEmployeesQuery({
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
  const canManageAccounts = permissions.includes('membership.invite') && !readOnly;
  const canEditEmployee = permissions.includes('employee.update') && !readOnly;
  const canTerminate =
    permissions.includes('employee.terminate') && !readOnly;
  const canRehire = permissions.includes('hiring.manage') && !readOnly;
  const canManageDocuments =
    permissions.includes('document.create') && !readOnly;

  const employees = data?.items ?? [];
  const visibleEmployees = showAll ? employees : employees.slice(0, 10);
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
          <span className="eyebrow">Colaboradores</span>
          <span className="module-chip">TH · Personal</span>
          <h1>Equipo de trabajo</h1>
          <p>
            Registra a las personas que ingresaron al proceso de selección,
            asigna su perfil de cargo y envíales acceso para que carguen sus
            documentos.
          </p>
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

      <section className="stats-grid" aria-label="Resumen de colaboradores">
        <article className="stat-card">
          <span className="stat-label">Colaboradores</span>
          <strong className="stat-value">{data?.total ?? 0}</strong>
          <span className="stat-hint">Registrados en tu alcance</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Con perfil de cargo</span>
          <strong className="stat-value">{withProfile}</strong>
          <span className="stat-hint">
            {employees.length - withProfile} sin perfil
          </span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Documentos pendientes</span>
          <strong className="stat-value">{pendingDocuments}</strong>
          <span className="stat-hint">Requisitos obligatorios por cargar</span>
        </article>
      </section>

      <section className="panel" aria-labelledby="employees-title">
        <div className="panel-header panel-header--stack">
          <div>
            <h2 id="employees-title">Colaboradores registrados</h2>
            <p>
              Crea la cuenta del colaborador con la contraseña que definas y
              compártela de forma segura. Al iniciar sesión quedará vinculado
              a su ficha.
            </p>
          </div>

          <div className="toolbar">
            <form
              className="toolbar-search"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
              }}
            >
              <input
                className="input"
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
                  }}
                >
                  Limpiar
                </button>
              )}
            </form>

            <select
              className="input select toolbar-select"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
              aria-label="Filtrar por sede"
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>
          <div className="row-actions" style={{ marginTop: 8 }}>
            <span className="toolbar-summary">
              <strong>{employees.length}</strong> colaboradores
              {!showAll && employees.length > 10 ? ' · mostrando 10' : ''}
            </span>
            {employees.length > 10 && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setShowAll((prev) => !prev)}
              >
                {showAll
                  ? 'Mostrar solo 10'
                  : `Ver todos (${employees.length})`}
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="table-loading">
            <span className="spinner" aria-hidden="true" />
            Cargando colaboradores…
          </div>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ◉
            </span>
            <h3>
              {search || siteFilter
                ? 'No encontramos colaboradores con ese filtro'
                : 'Aún no hay colaboradores'}
            </h3>
            <p>
              {search || siteFilter
                ? 'Prueba con otro término de búsqueda o cambia la sede.'
                : 'Registra a la primera persona que ingresó a la empresa para asignarle su perfil de cargo.'}
            </p>
            {canCreate && !search && !siteFilter && (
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
          <div className="table-wrap">
            <table className="data-table data-table--employees">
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
                      <td>
                        <div className="table-primary">{displayName}</div>
                        <div className="table-secondary">
                          {documentTypeLabels[employee.document_type] ??
                            employee.document_type}{' '}
                          {employee.document_number}
                        </div>
                        <div className="table-secondary">
                          {employee.email ?? 'Sin correo'}
                        </div>
                        <div className="table-secondary">
                          {employee.phone ?? 'Sin teléfono'}
                        </div>
                      </td>
                      <td>{employee.site_name}</td>
                      <td>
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
                      <td>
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
                      <td className="table-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => setProfileEmployee(employee)}
                          >
                            Perfil
                          </button>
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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

      <Modal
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
      </Modal>

      <Modal
        open={Boolean(profileEmployee)}
        title="Perfil del colaborador"
        eyebrow={
          profileEmployee
            ? `${profileEmployee.first_name} ${profileEmployee.last_name ?? ''}`.trim()
            : undefined
        }
        wide
        onClose={() => setProfileEmployee(null)}
      >
        {profileEmployee && (
          <EmployeeProfileView
            employeeId={profileEmployee.id}
            onBack={() => setProfileEmployee(null)}
          />
        )}
        {!canManageDocuments && (
          <p className="form-note">
            Tienes acceso de solo lectura a los documentos. Para cargar o
            reemplazar archivos se requiere el permiso de gestión documental.
          </p>
        )}
      </Modal>
    </>
  );
}
