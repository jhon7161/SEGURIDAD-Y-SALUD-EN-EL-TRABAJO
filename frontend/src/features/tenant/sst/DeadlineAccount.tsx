import { useAppSelector } from '../../../app/hooks';
import { useGetTenantUsersQuery } from '../../api/tenantApi';
declare module '../../api/tenantApi' {
  interface SstEcosystemPlanItem {
    notify_user_id?: string;
  }
  interface SstEcosystemTrainingItem {
    notify_user_id?: string;
  }
}
export function DeadlineAccount({
  value,
  change,
  disabled = false,
}: {
  value?: string;
  change?: (id: string | undefined) => void;
  disabled?: boolean;
}) {
  const allowed = useAppSelector((s) =>
    s.auth.context?.permissions.includes('membership.read'),
  );
  const users = useGetTenantUsersQuery(undefined, {
    skip: !allowed || (disabled && !value),
  });
  if (!allowed || (disabled && !value)) return null;
  const options =
    users.currentData?.items.filter(
      (u) => u.status === 'active' && u.user_id,
    ) ?? [];
  return (
    <label className="field">
      <span>Cuenta para avisos SST</span>
      <select
        className="input"
        name="notify_user_id"
        aria-label="Cuenta para avisos SST"
        disabled={disabled || users.isLoading || users.isError}
        {...(change
          ? {
              value: value ?? '',
              onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
                change(e.target.value || undefined),
            }
          : { defaultValue: '' })}
      >
        <option value="">Sin aviso personal</option>
        {value && !options.some((u) => u.user_id === value) && (
          <option value={value}>Cuenta vinculada</option>
        )}
        {options.map((u) => (
          <option key={u.user_id} value={u.user_id!}>
            {u.full_name} · {u.email}
          </option>
        ))}
      </select>
      <small>
        Si el responsable no tiene cuenta, deja “Sin aviso personal”: el equipo
        con permiso para gestionar SST verá el vencimiento.
      </small>
      {users.isError && <small>No se pudo consultar el directorio.</small>}
    </label>
  );
}
