import { useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { formatDate } from '../../lib/format';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetAreasQuery,
  useGetEmployeeMonthlyHistoryQuery,
  useGetTeamEmployeesQuery,
  type TeamHistoryCategory,
  type TeamHistoryEvent,
} from '../api/tenantApi';

const CATEGORY_LABELS: Record<TeamHistoryCategory, string> = {
  affiliation: 'Afiliaciones',
  contract: 'Contratos',
  request: 'Novedades',
  document: 'Documentos',
  shift: 'Turnos',
  epp: 'EPP',
  exam: 'EMO',
  induction: 'Inducción',
  lifecycle: 'Procesos',
  payroll: 'Nómina',
};

const CATEGORY_CLASSES: Record<TeamHistoryCategory, string> = {
  affiliation: 'badge badge--self-compliant',
  contract: 'badge badge--active',
  request: 'badge badge--self-partial',
  document: 'badge badge--pending',
  shift: 'badge badge--self-na',
  epp: 'badge badge--self-partial',
  exam: 'badge badge--self-partial',
  induction: 'badge badge--approved',
  lifecycle: 'badge badge--none',
  payroll: 'badge badge--self-compliant',
};

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function previousMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year!, monthNumber! - 2, 1));
  return date.toISOString().slice(0, 7);
}

function monthLabel(value: string): string {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year!, month! - 1, 1)));
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function eventAmount(event: TeamHistoryEvent): string {
  if (event.amount === null || event.amount === undefined) return '—';
  if (event.category === 'induction' || event.category === 'request') {
    return `${event.amount}%`;
  }
  if (event.category === 'contract' || event.category === 'payroll') {
    return formatMoney(event.amount);
  }
  return String(event.amount);
}

const EMPTY_LIST: never[] = [];

export function TenantTeamHistoryPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canReadAreas = permissions.includes('area.read');
  const [search, setSearch] = useState('');
  const [areaId, setAreaId] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedMonths, setSelectedMonths] = useState<string[]>([
    previousMonth(currentMonth()),
  ]);
  const [monthToAdd, setMonthToAdd] = useState(previousMonth(currentMonth()));
  const [categoryFilter, setCategoryFilter] = useState<
    TeamHistoryCategory | 'all'
  >('all');

  const { data: areasData } = useGetAreasQuery(undefined, {
    skip: !canReadAreas,
  });
  const areas = areasData?.items ?? [];
  const teamQuery = useGetTeamEmployeesQuery({
    search: search.trim() || undefined,
    area_id: areaId || undefined,
  });
  const employees = teamQuery.data?.items ?? EMPTY_LIST;
  const historyQuery = useGetEmployeeMonthlyHistoryQuery(
    { employeeId: selectedEmployeeId, months: selectedMonths },
    { skip: !selectedEmployeeId },
  );
  const history = historyQuery.data;

  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.id === selectedEmployeeId),
    [employees, selectedEmployeeId],
  );

  function addPreviousMonth() {
    const earliest = selectedMonths[0] ?? currentMonth();
    const next = previousMonth(earliest);
    if (selectedMonths.length >= 12 || selectedMonths.includes(next)) return;
    setSelectedMonths([next, ...selectedMonths].sort());
  }

  function addMonth() {
    if (
      !monthToAdd ||
      selectedMonths.length >= 12 ||
      selectedMonths.includes(monthToAdd)
    ) {
      return;
    }
    setSelectedMonths([...selectedMonths, monthToAdd].sort());
  }

  function removeMonth(month: string) {
    if (selectedMonths.length <= 1) return;
    setSelectedMonths(selectedMonths.filter((item) => item !== month));
  }

  const visibleMonths = [...(history?.months ?? [])].sort((a, b) =>
    b.month.localeCompare(a.month),
  );

  return (
    <>
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">Equipo · Historial mensual</span>
            <h2>Historial del equipo</h2>
            <p>
              Consulta los últimos meses de cada colaborador. Puedes agregar
              meses anteriores para revisar afiliaciones, contratos, novedades,
              documentos, turnos, EPP, EMO e inducción.
            </p>
          </div>
        </div>

        <div className="form-section">
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Buscar colaborador</span>
              <input
                className="input"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre o documento"
              />
            </label>
            {canReadAreas && (
              <label className="field">
                <span>Área</span>
                <select
                  className="input"
                  value={areaId}
                  onChange={(event) => setAreaId(event.target.value)}
                >
                  <option value="">Todas las áreas</option>
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>Agregar mes</span>
              <div className="row-actions">
                <input
                  className="input"
                  type="month"
                  value={monthToAdd}
                  onChange={(event) => setMonthToAdd(event.target.value)}
                />
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={addMonth}
                >
                  Agregar
                </button>
              </div>
            </label>
          </div>
          <div className="row-actions" style={{ marginTop: 8 }}>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={addPreviousMonth}
              disabled={selectedMonths.length >= 12}
            >
              Agregar mes anterior
            </button>
            {selectedMonths.map((month) => (
              <span key={month} className="chip">
                {monthLabel(month)}
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Quitar ${monthLabel(month)}`}
                  onClick={() => removeMonth(month)}
                  disabled={selectedMonths.length <= 1}
                >
                  {' '}
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {teamQuery.isError && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="error">
              {queryErrorMessage(
                teamQuery.error,
                'No se pudo cargar el equipo.',
              )}
            </Alert>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Documento</th>
                <th>Área</th>
                <th>Cargo</th>
                <th>Sede</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <div className="table-primary">
                      {employee.employee_name}
                    </div>
                  </td>
                  <td>
                    {employee.document_type} {employee.document_number}
                  </td>
                  <td>{employee.area_name ?? 'Sin área'}</td>
                  <td>{employee.position_name ?? 'Sin cargo'}</td>
                  <td>{employee.site_name}</td>
                  <td>{employee.employment_status}</td>
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        setSelectedEmployeeId(employee.id);
                        setCategoryFilter('all');
                      }}
                    >
                      Ver historial
                    </button>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && !teamQuery.isLoading && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay colaboradores visibles con esos filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedEmployeeId && (
        <section className="panel" aria-labelledby="team-history-title">
          <div className="panel-header">
            <div>
              <span className="module-chip">Historial mensual</span>
              <h2 id="team-history-title">
                {history?.employee.employee_name ??
                  selectedEmployee?.employee_name ??
                  'Colaborador'}
              </h2>
              <p>
                {history?.employee.document_type}{' '}
                {history?.employee.document_number}
                {history?.employee.area_name
                  ? ` · ${history.employee.area_name}`
                  : ''}
                {history?.employee.position_name
                  ? ` · ${history.employee.position_name}`
                  : ''}
              </p>
            </div>
            <label className="field">
              <span>Categoría</span>
              <select
                className="input"
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(
                    event.target.value as TeamHistoryCategory | 'all',
                  )
                }
              >
                <option value="all">Todas</option>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {historyQuery.isLoading && (
            <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
              Cargando historial…
            </p>
          )}
          {historyQuery.isError && (
            <div style={{ padding: '0 16px 16px' }}>
              <Alert tone="error">
                {queryErrorMessage(
                  historyQuery.error,
                  'No se pudo cargar el historial del colaborador.',
                )}
              </Alert>
            </div>
          )}

          {visibleMonths.map((month) => {
            const events =
              categoryFilter === 'all'
                ? month.events
                : month.events.filter(
                    (event) => event.category === categoryFilter,
                  );
            return (
              <div className="form-section" key={month.month}>
                <div className="form-section-heading form-section-heading--row">
                  <div>
                    <h3>{monthLabel(month.month)}</h3>
                    <p>
                      {month.summary.events} evento
                      {month.summary.events === 1 ? '' : 's'} registrado
                      {month.summary.events === 1 ? '' : 's'}.
                    </p>
                  </div>
                  <div className="row-actions">
                    {month.summary.affiliations > 0 && (
                      <span className="chip">
                        Afiliaciones {month.summary.affiliations}
                      </span>
                    )}
                    {month.summary.contracts > 0 && (
                      <span className="chip">
                        Contratos {month.summary.contracts}
                      </span>
                    )}
                    {month.summary.requests > 0 && (
                      <span className="chip">
                        Novedades {month.summary.requests}
                      </span>
                    )}
                    {month.summary.documents > 0 && (
                      <span className="chip">
                        Documentos {month.summary.documents}
                      </span>
                    )}
                    {month.summary.shifts > 0 && (
                      <span className="chip">
                        Turnos {month.summary.shifts} · {month.summary.hours} h
                      </span>
                    )}
                    {month.summary.epp > 0 && (
                      <span className="chip">EPP {month.summary.epp}</span>
                    )}
                    {month.summary.exams > 0 && (
                      <span className="chip">EMO {month.summary.exams}</span>
                    )}
                    {month.summary.induction > 0 && (
                      <span className="chip">
                        Inducción {month.summary.induction}
                      </span>
                    )}
                  </div>
                </div>

                {events.length === 0 ? (
                  <p className="form-note">
                    Sin eventos para esta categoría en el mes.
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Categoría</th>
                          <th>Evento</th>
                          <th>Detalle</th>
                          <th>Estado</th>
                          <th>Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((event, index) => (
                          <tr
                            key={`${event.event_date}-${event.event_type}-${index}`}
                          >
                            <td>{formatDate(event.event_date)}</td>
                            <td>
                              <span className={CATEGORY_CLASSES[event.category]}>
                                {CATEGORY_LABELS[event.category]}
                              </span>
                            </td>
                            <td>
                              <div className="table-primary">{event.title}</div>
                            </td>
                            <td className="table-secondary">
                              {event.detail ?? '—'}
                            </td>
                            <td>{event.status ?? '—'}</td>
                            <td>{eventAmount(event)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
