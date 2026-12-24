import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateRoleMutation,
  useUpdateRoleMutation,
  type RoleScope,
  type TenantPermission,
  type TenantRole,
} from '../api/tenantApi';

interface RoleFormDialogProps {
  open: boolean;
  role: TenantRole | null;
  permissions: TenantPermission[];
  onClose: () => void;
}

const scopeLabels: Record<RoleScope, string> = {
  tenant: 'Empresa',
  site: 'Sede',
};

export function RoleFormDialog({
  open,
  role,
  permissions,
  onClose,
}: RoleFormDialogProps) {
  const isEdit = Boolean(role);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState<RoleScope>('tenant');
  const [readOnly, setReadOnly] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createRole, { isLoading: creating }] = useCreateRoleMutation();
  const [updateRole, { isLoading: updating }] = useUpdateRoleMutation();

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, TenantPermission[]>();
    for (const permission of permissions) {
      const list = groups.get(permission.module) ?? [];
      list.push(permission);
      groups.set(permission.module, list);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions]);

  useEffect(() => {
    if (!open) return;
    setCode(role?.code ?? '');
    setName(role?.name ?? '');
    setDescription(role?.description ?? '');
    setScope(role?.scope ?? 'tenant');
    setReadOnly(role?.is_read_only ?? false);
    setSelected(new Set(role?.permission_codes ?? []));
    setSubmitError(null);
  }, [open, role]);

  function togglePermission(codeValue: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(codeValue)) {
        next.delete(codeValue);
      } else {
        next.add(codeValue);
      }
      return next;
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    if (!/^[a-z0-9_]+$/.test(code)) {
      setSubmitError(
        'El código solo debe contener minúsculas, números y guiones bajos',
      );
      return;
    }
    if (name.trim().length < 2) {
      setSubmitError('El nombre debe tener al menos 2 caracteres');
      return;
    }

    const permissionCodes = [...selected].sort();
    const payload = {
      code,
      name: name.trim(),
      description: description.trim() || undefined,
      scope,
      is_read_only: readOnly,
      permission_codes: permissionCodes,
    };

    try {
      if (role) {
        await updateRole({
          id: role.id,
          body: payload,
        }).unwrap();
      } else {
        await createRole(payload).unwrap();
      }
      onClose();
    } catch (error) {
      setSubmitError(
        queryErrorMessage(error, 'No se pudo guardar el rol. Intenta de nuevo.'),
      );
    }
  }

  const isLoading = creating || updating;

  return (
    <FullScreenView
      open={open}
      title={role ? 'Editar rol' : 'Nuevo rol'}
      eyebrow="Roles de la empresa"
      onClose={onClose}
    >
      <form className="form" onSubmit={onSubmit} noValidate>
        {submitError && (
          <p className="alert alert--error" role="alert">
            {submitError}
          </p>
        )}

        <section className="form-section">
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Código</span>
              <input
                className="input"
                placeholder="supervisor_ssoma"
                value={code}
                disabled={isEdit}
                onChange={(event) => setCode(event.target.value)}
              />
              {isEdit && (
                <span className="field-hint">
                  El código no se puede cambiar.
                </span>
              )}
            </label>
            <label className="field">
              <span>Nombre</span>
              <input
                className="input"
                placeholder="Supervisor SSOMA"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="field field--span-2">
              <span>Descripción</span>
              <input
                className="input"
                placeholder="Qué puede hacer este rol"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Alcance</span>
              <select
                className="input select"
                value={scope}
                onChange={(event) =>
                  setScope(event.target.value as RoleScope)
                }
              >
                {(['tenant', 'site'] as RoleScope[]).map((option) => (
                  <option key={option} value={option}>
                    {scopeLabels[option]}
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox-field checkbox-field--inline">
              <input
                type="checkbox"
                checked={readOnly}
                onChange={(event) => setReadOnly(event.target.checked)}
              />
              <span>Solo lectura</span>
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <h3>Permisos</h3>
            <p>
              Selecciona los permisos que tendrá este rol. Puedes ajustarlos en
              cualquier momento.
            </p>
          </div>

          <div className="permission-groups">
            {groupedPermissions.map(([module, modulePermissions]) => (
              <fieldset key={module} className="permission-group">
                <legend className="permission-group-title">
                  {module}
                </legend>
                {modulePermissions.map((permission) => {
                  const checked = selected.has(permission.code);
                  return (
                    <label
                      key={permission.code}
                      className="checkbox-field checkbox-field--permission"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(permission.code)}
                      />
                      <span>
                        <span className="permission-code">
                          {permission.code}
                        </span>
                        <span className="permission-desc">
                          {permission.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
        </section>

        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={isLoading}
          >
            {isLoading ? 'Guardando…' : role ? 'Guardar cambios' : 'Crear rol'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
