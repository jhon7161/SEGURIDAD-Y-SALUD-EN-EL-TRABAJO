import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import {
  useDeleteJobProfileMutation,
  useGetJobProfilesQuery,
  type JobProfile,
} from '../api/tenantApi';
import { JobProfileDialog } from './JobProfileDialog';
import { OpenFileButton } from './OpenFileButton';
import { requirementKindLabels } from './labels';

export function TenantJobProfilesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError, error } = useGetJobProfilesQuery();
  const [deleteJobProfile, { isLoading: deleting }] =
    useDeleteJobProfileMutation();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<JobProfile | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canManage = Boolean(
    context?.permissions.includes('job_profile.manage') && !context?.read_only,
  );

  const profiles = data ?? [];
  const totalRequirements = profiles.reduce(
    (total, profile) => total + profile.requirement_count,
    0,
  );
  const assignedEmployees = profiles.reduce(
    (total, profile) => total + profile.employee_count,
    0,
  );

  function openCreate() {
    setEditingProfile(null);
    setDialogOpen(true);
  }

  function openEdit(profile: JobProfile) {
    setEditingProfile(profile);
    setDialogOpen(true);
  }

  async function handleDelete(profile: JobProfile) {
    const confirmed = await confirmAction(
      `¿Eliminar el perfil de cargo "${profile.name}"? ` +
        'Los requisitos dejarán de mostrarse a los colaboradores asignados.',
    );
    if (!confirmed) return;

    setActionError(null);
    try {
      await deleteJobProfile(profile.id).unwrap();
    } catch (deleteError) {
      setActionError(
        queryErrorMessage(
          deleteError,
          'No se pudo eliminar el perfil de cargo.',
        ),
      );
    }
  }

  return (
    <>
      <div className="page-heading page-heading--row">
        <div>
          <span className="eyebrow">Perfiles de cargo</span>
          <h1>Requisitos por cargo</h1>
          <p>
            Define los diplomas, cursos y certificados que exige cada cargo y
            adjunta el PDF del perfil. Los colaboradores asignados ven estos
            requisitos automáticamente en Mi perfil.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--primary"
            onClick={openCreate}
          >
            Nuevo perfil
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
            'No se pudieron cargar los perfiles de cargo. Verifica tu conexión e inténtalo de nuevo.',
          )}
        </p>
      )}

      <section className="stats-grid" aria-label="Resumen de perfiles">
        <article className="stat-card">
          <span className="stat-label">Perfiles</span>
          <strong className="stat-value">{profiles.length}</strong>
          <span className="stat-hint">
            {profiles.filter((profile) => profile.is_active).length} activos
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Requisitos</span>
          <strong className="stat-value">{totalRequirements}</strong>
          <span className="stat-hint">Documentos exigidos en total</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Asignaciones</span>
          <strong className="stat-value">{assignedEmployees}</strong>
          <span className="stat-hint">Colaboradores con perfil</span>
        </article>
      </section>

      <section className="panel" aria-labelledby="job-profiles-title">
        <div className="panel-header">
          <div>
            <h2 id="job-profiles-title">Perfiles registrados</h2>
            <p>
              Un requisito agregado a un perfil se aplica de inmediato a todos
              los colaboradores que lo tienen asignado.
            </p>
          </div>
          <span className="count-pill">
            {profiles.length}{' '}
            {profiles.length === 1 ? 'perfil' : 'perfiles'}
          </span>
        </div>

        {isLoading ? (
          <div className="table-loading">
            <span className="spinner" aria-hidden="true" />
            Cargando perfiles…
          </div>
        ) : profiles.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ▤
            </span>
            <h3>Aún no hay perfiles de cargo</h3>
            <p>
              Crea el primer perfil con sus requisitos documentales y adjunta el
              PDF con la descripción del cargo.
            </p>
            {canManage && (
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                Crear perfil
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Perfiles de cargo</caption>
              <thead>
                <tr>
                  <th scope="col">Perfil</th>
                  <th scope="col">Requisitos</th>
                  <th scope="col" className="table-number">
                    Colaboradores
                  </th>
                  <th scope="col">PDF</th>
                  <th scope="col">Estado</th>
                  <th scope="col" className="table-actions">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td>
                      <div className="table-primary">{profile.name}</div>
                      <div className="table-secondary">
                        {profile.description ?? 'Sin descripción'}
                      </div>
                    </td>
                    <td>
                      {profile.requirements.length === 0 ? (
                        <span className="table-secondary">Sin requisitos</span>
                      ) : (
                        <div className="chip-row">
                          {profile.requirements.map((requirement) => (
                            <span
                              key={requirement.id}
                              className="chip"
                              title={
                                requirement.description ??
                                requirementKindLabels[requirement.kind]
                              }
                            >
                              {requirement.name}
                              {requirement.is_required ? '' : ' (opcional)'}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="table-number">{profile.employee_count}</td>
                    <td>
                      {profile.pdf_path ? (
                        <OpenFileButton
                          bucket="job-profiles"
                          path={profile.pdf_path}
                          label="Abrir PDF"
                          onError={setActionError}
                        />
                      ) : (
                        <span className="table-secondary">Sin PDF</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          profile.is_active
                            ? 'badge badge--active'
                            : 'badge badge--inactive'
                        }
                      >
                        {profile.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="table-actions">
                      <div className="row-actions">
                        {canManage && (
                          <>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEdit(profile)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small button--danger"
                              onClick={() => void handleDelete(profile)}
                              disabled={deleting}
                            >
                              Eliminar
                            </button>
                          </>
                        )}
                        {!canManage && (
                          <span className="table-secondary">Solo lectura</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <JobProfileDialog
        open={dialogOpen}
        profile={editingProfile}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
