import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly, formatDateTime } from '../../lib/format';
import {
  useGetEmployeeRequestInboxQuery,
  useGetMyEmployeeRequestsQuery,
  type EmployeeRequestStatus,
  type TenantEmployeeRequest,
} from '../api/tenantApi';
import { EmployeeRequestDialog } from './EmployeeRequestDialog';
import { EmployeeRequestFilters } from './EmployeeRequestFilters';
import type { RequestTypeFilter } from './EmployeeRequestFilters';
import { EmployeeRequestReviewDialog } from './EmployeeRequestReviewDialog';
import { OpenFileButton } from './OpenFileButton';
import {
  badgeClass,
  employeeRequestStatusLabels,
  employeeRequestTypeLabels,
} from './labels';

type Tab = 'mine' | 'inbox';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function previousMonth(value: string): string {
  const base = value || currentMonth();
  const [year, monthNumber] = base.split('-').map(Number);
  const date = new Date(Date.UTC(year!, monthNumber! - 2, 1));
  return date.toISOString().slice(0, 7);
}

function dateRange(request: TenantEmployeeRequest): string {
  const start = formatDateOnly(request.start_date);
  if (!request.end_date || request.end_date === request.start_date) return start;
  return `${start} al ${formatDateOnly(request.end_date)}`;
}

function requestDays(request: TenantEmployeeRequest): number {
  const start = Date.parse(`${request.start_date}T00:00:00Z`);
  const end = Date.parse(
    `${request.end_date ?? request.start_date}T00:00:00Z`,
  );
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

export function EmployeeRequestsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const readOnly = Boolean(context?.read_only);
  const hasEmployee = Boolean(context?.employee_id);

  const canReview =
    (Boolean(context?.can_review_requests) ||
      permissions.includes('employee_request.review')) &&
    !readOnly;
  const canCreateOwn =
    permissions.includes('employee_request.create') && !readOnly && hasEmployee;
  const canCreateOnBehalf =
    permissions.includes('employee_request.create') &&
    !readOnly &&
    (permissions.includes('employee_request.review') ||
      permissions.includes('sst.manage'));
  const canCreate = canCreateOwn || canCreateOnBehalf;
  const [createMode, setCreateMode] = useState<'self' | 'on_behalf'>('self');
  const canSeeMine =
    hasEmployee && permissions.includes('employee_request.read');

  const [tab, setTab] = useState<Tab>(canReview ? 'inbox' : 'mine');
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeRequestStatus>(
    'all',
  );
  const [typeFilter, setTypeFilter] = useState<RequestTypeFilter>(
    canReview ? 'absence' : 'all',
  );
  const [monthFilter, setMonthFilter] = useState(() => currentMonth());
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewing, setReviewing] = useState<TenantEmployeeRequest | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const activeTab: Tab =
    tab === 'inbox' && !canReview ? 'mine' : tab === 'mine' && !canSeeMine
      ? 'inbox'
      : tab;

  const filters = {
    status: statusFilter === 'all' ? undefined : statusFilter,
    request_type:
      typeFilter !== 'all' && typeFilter !== 'absence'
        ? typeFilter
        : undefined,
    request_types:
      typeFilter === 'absence'
        ? 'incapacidad,licencia,soat,calamidad'
        : undefined,
    month: monthFilter || undefined,
  };

  const mineQuery = useGetMyEmployeeRequestsQuery(filters, {
    skip: !canSeeMine || activeTab !== 'mine',
  });
  const inboxQuery = useGetEmployeeRequestInboxQuery(filters, {
    skip: !canReview || activeTab !== 'inbox',
  });

  const activeQuery = activeTab === 'inbox' ? inboxQuery : mineQuery;
  const requests = activeQuery.data?.items ?? [];
  const pendingCount = requests.filter(
    (request) => request.status === 'pending',
  ).length;

  function refresh() {
    setActionError(null);
    if (canSeeMine) void mineQuery.refetch();
    if (canReview) void inboxQuery.refetch();
  }

  const showEmpty = !activeQuery.isLoading && requests.length === 0;
  const noAccess = !canSeeMine && !canReview;

  return (
    <>
      <div className="page-heading page-heading--row">
        <div>
          <span className="eyebrow">Novedades</span>
          <span className="module-chip">SST · Novedades</span>
          <h1>Incapacidades, licencias, casos SOAT y calamidad</h1>
          <p>
            Reporta una novedad con su documento de soporte. Tu coordinador
            recibe una alerta, la revisa y su respuesta queda visible aquí.
            Filtra por mes y tipo para revisar incapacidades, licencias, casos
            SOAT y calamidad.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              setCreateMode(canCreateOnBehalf ? 'on_behalf' : 'self');
              setCreateOpen(true);
            }}
          >
            {canCreateOnBehalf ? 'Registrar novedad' : 'Nueva novedad'}
          </button>
        )}
      </div>

      {actionError && (
        <p className="alert alert--error" role="alert">
          {actionError}
        </p>
      )}

      {noAccess ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            ⚠
          </span>
          <h3>No tienes acceso a novedades</h3>
          <p>
            Tu usuario no está vinculado a un colaborador y no cuenta con el
            permiso para revisar novedades de la empresa.
          </p>
        </div>
      ) : (
        <>
          <div className="tab-row" role="tablist" aria-label="Novedades">
            {canSeeMine && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mine'}
                className={`tab${activeTab === 'mine' ? ' tab--active' : ''}`}
                onClick={() => setTab('mine')}
              >
                Mis novedades
              </button>
            )}
            {canReview && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'inbox'}
                className={`tab${activeTab === 'inbox' ? ' tab--active' : ''}`}
                onClick={() => setTab('inbox')}
              >
                Por revisar
                {activeTab === 'inbox' && pendingCount > 0 && (
                  <span className="tab-count">{pendingCount}</span>
                )}
              </button>
            )}
          </div>

          <section className="panel" aria-labelledby="requests-title">
            <div className="panel-header panel-header--stack">
              <div>
                <h2 id="requests-title">
                  {activeTab === 'inbox'
                    ? 'Bandeja de revisión'
                    : 'Mis novedades'}
                </h2>
                <p>
                  {activeTab === 'inbox'
                    ? 'Aprueba o rechaza las novedades reportadas por tu equipo. El colaborador verá tu respuesta.'
                    : 'Aquí puedes seguir el estado de cada novedad y leer la respuesta de tu coordinador.'}
                </p>
              </div>

              <EmployeeRequestFilters
                month={monthFilter}
                onMonthChange={setMonthFilter}
                type={typeFilter}
                onTypeChange={setTypeFilter}
                status={statusFilter}
                onStatusChange={setStatusFilter}
                onPreviousMonth={() =>
                  setMonthFilter(previousMonth(monthFilter))
                }
                onCurrentMonth={() => setMonthFilter(currentMonth())}
                onAllMonths={() => setMonthFilter('')}
              />
              <span className="count-pill">
                {activeQuery.data?.total ?? 0}{' '}
                {activeQuery.data?.total === 1 ? 'novedad' : 'novedades'}
              </span>
            </div>

            {activeQuery.isLoading ? (
              <div className="table-loading">
                <span className="spinner" aria-hidden="true" />
                Cargando novedades…
              </div>
            ) : activeQuery.isError ? (
              <div className="empty-state">
                <h3>No se pudieron cargar las novedades</h3>
                <p>
                  {queryErrorMessage(
                    activeQuery.error,
                    'Verifica tu conexión e inténtalo de nuevo.',
                  )}
                </p>
              </div>
            ) : showEmpty ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">
                  ✉
                </span>
                <h3>
                  {statusFilter !== 'all' ||
                  typeFilter !== 'all' ||
                  monthFilter !== currentMonth()
                    ? 'No hay novedades con ese filtro'
                    : activeTab === 'inbox'
                      ? 'No hay novedades por revisar'
                      : 'Todavía no has reportado novedades'}
                </h3>
                <p>
                  {activeTab === 'inbox'
                    ? 'Cuando alguien de tu equipo reporte una incapacidad, licencia, caso SOAT o calamidad, aparecerá en esta bandeja.'
                    : 'Cuando necesites reportar una incapacidad, licencia, caso SOAT o calamidad, usa el botón Nueva novedad y adjunta el soporte.'}
                </p>
                {activeTab === 'mine' && canCreate && (
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => {
                      setCreateMode(canCreateOnBehalf ? 'on_behalf' : 'self');
                      setCreateOpen(true);
                    }}
                  >
                    Reportar novedad
                  </button>
                )}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--wide">
                  <caption className="sr-only">
                    {activeTab === 'inbox'
                      ? 'Novedades por revisar'
                      : 'Mis novedades'}
                  </caption>
                  <thead>
                    <tr>
                      {activeTab === 'inbox' && (
                        <th scope="col">Colaborador</th>
                      )}
                      <th scope="col">Novedad</th>
                      <th scope="col">Fechas</th>
                      <th scope="col">Radicada</th>
                      <th scope="col">Soporte</th>
                      <th scope="col">Estado</th>
                      <th scope="col">
                        {activeTab === 'inbox' ? 'Revisión' : 'Respuesta'}
                      </th>
                      <th scope="col" className="table-actions">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id}>
                        {activeTab === 'inbox' && (
                          <td>
                            <div className="table-primary">
                              {request.employee_name}
                            </div>
                            <div className="table-secondary">
                              {request.site_name ?? 'Sin sede'}
                              {request.job_profile_name
                                ? ` · ${request.job_profile_name}`
                                : ''}
                            </div>
                          </td>
                        )}
                        <td>
                          <div className="table-primary">
                            {employeeRequestTypeLabels[request.request_type] ??
                              request.request_type}
                          </div>
                          <div className="table-secondary">
                            {request.subject ?? 'Sin asunto'}
                          </div>
                          {request.payment_percentage !== null && (
                            <div className="table-secondary">
                              Pago: {request.payment_percentage}%
                            </div>
                          )}
                        </td>
                        <td>
                          {dateRange(request)}
                          <div className="table-secondary">
                            {requestDays(request)}{' '}
                            {requestDays(request) === 1 ? 'día' : 'días'}
                          </div>
                        </td>
                        <td className="table-secondary">
                          {formatDateTime(request.created_at)}
                        </td>
                        <td>
                          {request.document_path && request.document_name ? (
                            <OpenFileButton
                              bucket="employee-documents"
                              path={request.document_path}
                              label={request.document_name}
                              onError={setActionError}
                            />
                          ) : (
                            <span className="table-secondary">
                              Sin documento
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={badgeClass(request.status)}>
                            {employeeRequestStatusLabels[request.status] ??
                              request.status}
                          </span>
                        </td>
                        <td>
                          {request.status === 'pending' ? (
                            <span className="table-secondary">
                              En revisión
                            </span>
                          ) : (
                            <>
                              <div className="table-primary">
                                {request.reviewed_at
                                  ? formatDateTime(request.reviewed_at)
                                  : '—'}
                              </div>
                              <div className="table-secondary">
                                {request.review_notes ??
                                  'Sin observaciones adicionales'}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="table-actions">
                          <div className="row-actions">
                            {canReview &&
                              activeTab === 'inbox' &&
                              request.status === 'pending' && (
                                <button
                                  type="button"
                                  className="button button--primary button--small"
                                  onClick={() => setReviewing(request)}
                                >
                                  Revisar
                                </button>
                              )}
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => setReviewing(request)}
                            >
                              Ver detalle
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <EmployeeRequestDialog
        open={createOpen}
        mode={createMode}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          if (createMode === 'self' && canSeeMine) setTab('mine');
          else if (canReview) setTab('inbox');
          refresh();
        }}
      />

      <EmployeeRequestReviewDialog
        open={Boolean(reviewing)}
        request={reviewing}
        onClose={() => setReviewing(null)}
        onReviewed={refresh}
      />
    </>
  );
}
