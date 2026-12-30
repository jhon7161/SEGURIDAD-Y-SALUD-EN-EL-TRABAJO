import { currentYear as colombiaYear } from '../../lib/year';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import {
  useGetComplianceMyQuery,
  type ComplianceInstance,
} from '../api/tenantApi';
import {
  AREA_SHORT_LABELS,
  STATUS_CLASSES,
  STATUS_LABELS,
  daysLabel,
  defaultAnnualYear,
} from './complianceUi';

/**
 * Bloque “Mis pendientes” para el perfil propio del colaborador.
 * Consulta la vigencia en curso y la siguiente (en diciembre) porque las
 * obligaciones asignadas pueden cruzar el cambio de año.
 */
export function ComplianceMyPendingCard() {
  const currentYear = colombiaYear;
  const annualYear = defaultAnnualYear();
  const currentQuery = useGetComplianceMyQuery({ year: currentYear });
  const nextQuery = useGetComplianceMyQuery(
    { year: annualYear },
    { skip: annualYear === currentYear },
  );

  const items = useMemo(() => {
    const merged = new Map<string, ComplianceInstance>();
    for (const item of [
      ...(currentQuery.data?.items ?? []),
      ...(nextQuery.data?.items ?? []),
    ]) {
      merged.set(item.id, item);
    }
    return [...merged.values()]
      .filter((item) =>
        ['pending', 'in_progress'].includes(item.status),
      )
      .sort((a, b) =>
        a.due_date === b.due_date
          ? a.title.localeCompare(b.title, 'es')
          : a.due_date.localeCompare(b.due_date),
      );
  }, [currentQuery.data?.items, nextQuery.data?.items]);

  const isLoading =
    currentQuery.isLoading || (annualYear !== currentYear && nextQuery.isLoading);
  const isError =
    currentQuery.isError || (annualYear !== currentYear && nextQuery.isError);
  const error = currentQuery.error ?? nextQuery.error;

  return (
    <section
      id="mis-pendientes"
      className="form-section compliance-my-pending"
      aria-labelledby="my-compliance-pending-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="eyebrow">Cumplimiento anual · Mis pendientes</span>
          <h2 id="my-compliance-pending-title">
            Obligaciones asignadas a tu usuario
          </h2>
          <p>
            Revisa las obligaciones legales que te corresponden, su fecha de
            vencimiento y el estado calculado por la empresa.
          </p>
        </div>
        <Link
          to="/app/comites?seccion=convivencia&vista=gestion&canal=1"
          className="button button--ghost button--small"
        >
          Canal confidencial de convivencia
        </Link>
      </div>

      {isLoading ? (
        <p className="table-secondary" role="status">
          <span className="spinner" aria-hidden="true" /> Cargando tus
          obligaciones…
        </p>
      ) : isError ? (
        <Alert tone="error" title="No se pudieron cargar tus pendientes">
          <p>
            {queryErrorMessage(
              error,
              'Intenta de nuevo en unos minutos.',
            )}
          </p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              void currentQuery.refetch();
              if (annualYear !== currentYear) void nextQuery.refetch();
            }}
          >
            Reintentar
          </button>
        </Alert>
      ) : items.length === 0 ? (
        <Alert tone="success">
          No tienes obligaciones de cumplimiento pendientes asignadas para{' '}
          {annualYear === currentYear
            ? currentYear
            : `${currentYear} ni ${annualYear}`}
          . Si te asignan una nueva, aparecerá aquí y en tus notificaciones.
        </Alert>
      ) : (
        <ul className="compliance-my-list">
          {items.map((item) => (
            <li key={item.id}>
              <div className="compliance-my-list__main">
                <div className="compliance-my-list__badges">
                  <span className={STATUS_CLASSES[item.effective_status]}>
                    {STATUS_LABELS[item.effective_status]}
                  </span>
                  <span className="chip">
                    {AREA_SHORT_LABELS[item.area] ?? item.area}
                  </span>
                  <span className="table-secondary">Vigencia {item.year}</span>
                </div>
                <Link
                  to={`/app/cumplimiento?obligacion=${item.id}`}
                  className="compliance-item-link compliance-my-list__title"
                >
                  {item.title}
                </Link>
                <p className="table-secondary">
                  Vence el {formatDateOnly(item.due_date)} · {daysLabel(item)}
                  {item.responsible_name ? ` · ${item.responsible_name}` : ''}
                </p>
              </div>
              <Link
                to={`/app/cumplimiento?obligacion=${item.id}`}
                className="button button--secondary button--small"
              >
                Gestionar
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
