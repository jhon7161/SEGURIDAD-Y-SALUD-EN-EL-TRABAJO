import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import {
  useDeleteRoleMutation,
  useGetRolePermissionsQuery,
  useGetRolesQuery,
  type TenantRole,
} from '../api/tenantApi';
import { RoleFormDialog } from './RoleFormDialog';
import { badgeClass } from './labels';

const scopeLabels: Record<string, string> = {
  tenant: 'Empresa',
  site: 'Sede',
};

export function TenantRolesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError, refetch } = useGetRolesQuery();
  const { data: permissions } = useGetRolePermissionsQuery();

  const [formOpen, setFormOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<TenantRole | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [deleteRole, { isLoading: deleting }] = useDeleteRoleMutation();

  const roles = data ?? [];
  const canCreateRole = context?.permissions.includes('role.create') ?? false;
  const canUpdateRole = context?.permissions.includes('role.update') ?? false;
  const canDeleteRole = context?.permissions.includes('role.delete') ?? false;

  function handleCreate() {
    setEditingRole(null);
    setFormOpen(true);
  }

  function handleEdit(role: TenantRole) {
    setEditingRole(role);
    setFormOpen(true);
  }

  async function handleDelete(role: TenantRole) {
    const confirmed = await confirmAction(
      `¿Eliminar el rol "${role.name}"? Esta acción no se puede deshacer. ` +
        'Si tiene miembros asignados, primero debes revocarles el rol.',
    );
    if (!confirmed) return;
    setDeleteError(null);
    try {
      await deleteRole(role.id).unwrap();
      void refetch();
    } catch (error) {
      setDeleteError(
        queryErrorMessage(error, 'No se pudo eliminar el rol.'),
      );
    }
  }

  return (
    <section className="panel" aria-labelledby="roles-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">Seguridad · Roles</span>
          <h2 id="roles-title">Roles de la empresa</h2>
          <p>
            Define roles personalizados con los permisos exactos que necesita tu
            equipo. Los roles del sistema son fijos; los personalizados los
            gestionas tú.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary button--small"
          onClick={handleCreate}
          disabled={!canCreateRole}
        >
          Nuevo rol
        </button>
      </div>

      {deleteError && (
        <p className="alert alert--error" role="alert">
          {deleteError}
        </p>
      )}

      {isError && (
        <p className="alert alert--error" role="alert">
          No se pudieron cargar los roles. Verifica tu conexión e inténtalo de
          nuevo.
        </p>
      )}

      {isLoading ? (
        <div className="table-loading">
          <span className="spinner" aria-hidden="true" />
          Cargando roles…
        </div>
      ) : roles.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            ⚖
          </span>
          <h3>Aún no hay roles personalizados</h3>
          <p>
            Tu empresa ya cuenta con los roles del sistema (Administrador,
            Supervisor, etc.). Crea un rol a tu medida cuando lo necesites.
          </p>
          <button
            type="button"
            className="button button--primary"
            onClick={handleCreate}
            disabled={!canCreateRole}
          >
            Crear primer rol
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">Roles de la empresa</caption>
            <thead>
              <tr>
                <th scope="col">Rol</th>
                <th scope="col">Alcance</th>
                <th scope="col">Tipo</th>
                <th scope="col" className="table-number">
                  Miembros
                </th>
                <th scope="col" className="table-number">
                  Permisos
                </th>
                <th scope="col" className="table-actions">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td>
                    <div className="table-primary">{role.name}</div>
                    <div className="table-secondary">
                      {role.description ?? role.code}
                    </div>
                  </td>
                  <td>
                    <span className={badgeClass(role.scope)}>
                      {scopeLabels[role.scope] ?? role.scope}
                    </span>
                  </td>
                  <td>
                    {role.is_system ? (
                      <span className="badge badge--system">Sistema</span>
                    ) : (
                      <span className="badge badge--custom">Personalizado</span>
                    )}
                    {role.is_read_only && (
                      <span className="badge badge--read-only">Solo lectura</span>
                    )}
                  </td>
                  <td className="table-number">
                    {role.member_count.toLocaleString('es-CO')}
                  </td>
                  <td className="table-number">
                    {role.permission_codes.length}
                  </td>
                  <td className="table-actions">
                    {!role.is_system && (
                      <>
                        {canUpdateRole && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => handleEdit(role)}
                          >
                            Editar
                          </button>
                        )}
                        {canDeleteRole && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => handleDelete(role)}
                            disabled={deleting}
                          >
                            Eliminar
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <RoleFormDialog
          open={formOpen}
          role={editingRole}
          permissions={permissions ?? []}
          onClose={() => setFormOpen(false)}
        />
      )}
    </section>
  );
}
