import { currentYear } from '../../../lib/year';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import { useGetSstStandardWorkspaceQuery } from '../../api/tenantApi';
import { Standard261 } from './components/Standard261';

const CURRENT_YEAR = currentYear;

/**
 * Rendición de cuentas del estándar 2.6.1 cargada en línea dentro de Dirección.
 * Conserva el año de la URL y evita redirigir al estándar.
 */
export function TenantSstAccountabilityPage() {
  const [searchParams] = useSearchParams();
  const context = useAppSelector((state) => state.auth.context);
  const rawYear = Number(searchParams.get('year') ?? CURRENT_YEAR);
  const year =
    Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
      ? rawYear
      : CURRENT_YEAR;
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const { data, isLoading, isError, error, refetch } =
    useGetSstStandardWorkspaceQuery({ code: '2.6.1', year });

  if (isError) {
    return (
      <Alert tone="error" title="No se pudo cargar la rendición de cuentas">
        {queryErrorMessage(
          error,
          'Revisa la conexión con el servidor y vuelve a intentar.',
        )}{' '}
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void refetch()}
        >
          Reintentar
        </button>
      </Alert>
    );
  }

  if (isLoading || !data || data.year !== year) {
    return (
      <section className="form-section standard-panel">
        <p className="table-secondary">
          Cargando la rendición de cuentas del año {year}…
        </p>
      </section>
    );
  }

  return (
    <Standard261
      workspace={data}
      canManage={canManage}
      onChanged={() => {
        void refetch();
      }}
    />
  );
}
