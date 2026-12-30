import { currentYear as colombiaYear } from '../../lib/year';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import {
  useCreateComplianceInstanceMutation,
  useGetComplianceInstancesQuery,
  useGetEmployeesQuery,
  useGetTenantUsersQuery,
  type ComplianceArea,
  type ComplianceEffectiveStatus,
  type ComplianceInstance,
  type CreateComplianceInstanceInput,
} from '../api/tenantApi';
import {
  CompliancePageHeader,
  useComplianceYear,
} from './ComplianceChrome';
import {
  AREA_LABELS,
  AREA_ORDER,
  AREA_SHORT_LABELS,
  MONTH_NAMES,
  MONTH_SHORT_NAMES,
  STATUS_CLASSES,
  STATUS_LABELS,
  defaultAnnualYear,
  downloadComplianceCsv,
  downloadComplianceIcs,
  formatPercent,
  pct,
} from './complianceUi';

type CalendarView = 'month' | 'year' | 'list';

const STATUS_FILTERS: ComplianceEffectiveStatus[] = [
  'overdue',
  'due_soon',
  'pending',
  'in_progress',
  'done',
  'not_applicable',
];

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function monthOf(dateOnly: string): number {
  return Number(dateOnly.slice(5, 7));
}

function dayOf(dateOnly: string): number {
  return Number(dateOnly.slice(8, 10));
}

function defaultDueDateForYear(year: number): string {
  const today = new Date();
  if (year === today.getFullYear()) {
    return `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }
  return `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(Math.min(today.getDate(), 28)).padStart(2, '0')}`;
}

function CalendarEventChip({
  item,
  compact = false,
}: {
  item: ComplianceInstance;
  compact?: boolean;
}) {
  return (
    <Link
      to={`/app/cumplimiento?obligacion=${item.id}`}
      className={`compliance-event compliance-event--${item.effective_status}${
        compact ? ' compliance-event--compact' : ''
      }`}
      title={`${item.title} · ${STATUS_LABELS[item.effective_status]}`}
    >
      <span className="compliance-event__title">{item.title}</span>
      {!compact && (
        <span className="compliance-event__meta">
          {AREA_SHORT_LABELS[item.area] ?? item.area} ·{' '}
          {STATUS_LABELS[item.effective_status]}
        </span>
      )}
    </Link>
  );
}

function MonthCalendar({
  year,
  month,
  items,
  onAddOnDate,
}: {
  year: number;
  month: number;
  items: ComplianceInstance[];
  onAddOnDate?: (date: string) => void;
}) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const offset = (firstDay + 6) % 7; // lunes como primer día
  const daysInMonth = new Date(year, month, 0).getDate();
  const byDay = new Map<number, ComplianceInstance[]>();
  for (const item of items) {
    if (item.year !== year || monthOf(item.due_date) !== month) continue;
    const day = dayOf(item.due_date);
    const list = byDay.get(day) ?? [];
    list.push(item);
    byDay.set(day, list);
  }
  const cells: Array<number | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="compliance-calendar-desktop">
        <div className="compliance-calendar" aria-label={`Calendario de ${MONTH_NAMES[month - 1]} ${year}`}>
          <div className="compliance-calendar__weekdays" aria-hidden="true">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="compliance-calendar__grid">
            {cells.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="compliance-calendar__cell compliance-calendar__cell--empty"
                    aria-hidden="true"
                  />
                );
              }
              const date = isoDate(year, month, day);
              const events = (byDay.get(day) ?? []).sort((a, b) =>
                a.title.localeCompare(b.title, 'es'),
              );
              const isToday = date === today;
              return (
                <div
                  key={date}
                  className={`compliance-calendar__cell${
                    isToday ? ' compliance-calendar__cell--today' : ''
                  }${events.length > 0 ? ' compliance-calendar__cell--with-events' : ''}`}
                >
                  <div className="compliance-calendar__day">
                    <span>{day}</span>
                    <span className="compliance-calendar__day-tools">
                      {isToday && <small>Hoy</small>}
                      {onAddOnDate && (
                        <button
                          type="button"
                          className="compliance-calendar__add"
                          onClick={() => onAddOnDate(date)}
                          aria-label={`Agregar tarea el ${date}`}
                          title={`Agregar tarea el ${date}`}
                        >
                          +
                        </button>
                      )}
                    </span>
                  </div>
                  {events.length > 0 && (
                    <div className="compliance-calendar__events">
                      {events.slice(0, 3).map((item) => (
                        <CalendarEventChip key={item.id} item={item} compact />
                      ))}
                      {events.length > 3 && (
                        <span className="compliance-calendar__more">
                          +{events.length - 3} más
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="compliance-calendar-mobile" aria-label={`Lista mensual de ${MONTH_NAMES[month - 1]} ${year}`}>
        {items.length === 0 ? (
          <p className="table-secondary">
            No hay obligaciones para los filtros seleccionados en este mes.
          </p>
        ) : (
          <ul className="compliance-mobile-month-list">
            {[...items]
              .sort((a, b) => a.due_date.localeCompare(b.due_date))
              .map((item) => (
                <li key={item.id}>
                  <span className="compliance-mobile-month-list__day">
                    {formatDateOnly(item.due_date)}
                  </span>
                  <Link
                    to={`/app/cumplimiento?obligacion=${item.id}`}
                    className="table-primary compliance-item-link"
                  >
                    {item.title}
                  </Link>
                  <div className="row-actions">
                    <span className={STATUS_CLASSES[item.effective_status]}>
                      {STATUS_LABELS[item.effective_status]}
                    </span>
                    <span className="table-secondary">
                      {AREA_SHORT_LABELS[item.area] ?? item.area}
                    </span>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </>
  );
}

interface TaskDraft {
  title: string;
  area: ComplianceArea;
  category: string;
  due_date: string;
  description: string;
  evidence_hint: string;
  stepsText: string;
  responsible_name: string;
  responsible_user_id: string;
  responsible_employee_id: string;
  notes: string;
}

function emptyTaskDraft(year: number): TaskDraft {
  return {
    title: '',
    area: 'sst',
    category: 'Tarea manual',
    due_date: defaultDueDateForYear(year),
    description: '',
    evidence_hint: '',
    stepsText: '',
    responsible_name: '',
    responsible_user_id: '',
    responsible_employee_id: '',
    notes: '',
  };
}

export function ComplianceCalendarPage({ hideNav = false }: { hideNav?: boolean } = {}) {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canManage =
    permissions.includes('compliance.manage') && !context?.read_only;
  const [searchParams, setSearchParams] = useSearchParams();
  const [year, setYear] = useComplianceYear(defaultAnnualYear);
  const currentMonth = new Date().getMonth() + 1;
  const nowYear = colombiaYear;

  const viewParam = searchParams.get('view');
  const view: CalendarView =
    viewParam === 'year' || viewParam === 'list' ? viewParam : 'month';
  const rawMonth = Number(searchParams.get('month'));
  const month =
    Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12
      ? rawMonth
      : year === nowYear
        ? currentMonth
        : 1;
  const areaParam = searchParams.get('area');
  const area =
    areaParam && AREA_ORDER.includes(areaParam as ComplianceArea)
      ? (areaParam as ComplianceArea)
      : '';
  const statusParam = searchParams.get('status');
  const status =
    statusParam &&
    STATUS_FILTERS.includes(statusParam as ComplianceEffectiveStatus)
      ? (statusParam as ComplianceEffectiveStatus)
      : '';
  const search = searchParams.get('q') ?? '';
  const responsible = searchParams.get('responsible_user_id') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';

  const [searchDraft, setSearchDraft] = useState(search);
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskDraft, setTaskDraft] = useState<TaskDraft>(() =>
    emptyTaskDraft(year),
  );
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);

  const query = useGetComplianceInstancesQuery({ year, limit: 1000 });
  const allItems = query.data?.items ?? [];
  const [createTask, createTaskState] = useCreateComplianceInstanceMutation();
  const usersQuery = useGetTenantUsersQuery(undefined, {
    skip:
      !taskOpen || !canManage || !permissions.includes('membership.read'),
  });
  const employeesQuery = useGetEmployeesQuery(
    {},
    {
      skip:
        !taskOpen || !canManage || !permissions.includes('employee.read'),
    },
  );
  const users = (usersQuery.data?.items ?? []).filter(
    (user) => user.status === 'active' && Boolean(user.user_id),
  );
  const employees = (employeesQuery.data?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );

  const responsibleOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allItems) {
      if (item.responsible_user_id) {
        map.set(
          item.responsible_user_id,
          item.responsible_name ?? 'Usuario responsable',
        );
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const term = normalize(search.trim());
    return allItems
      .filter((item) => {
        if (area && item.area !== area) return false;
        if (status && item.effective_status !== status) return false;
        if (responsible && item.responsible_user_id !== responsible) return false;
        if (from && item.due_date < from) return false;
        if (to && item.due_date > to) return false;
        if (term) {
          const haystack = normalize(
            [
              item.title,
              item.description ?? '',
              item.legal_norm ?? '',
              item.legal_article ?? '',
              item.category ?? '',
              item.responsible_name ?? '',
              AREA_LABELS[item.area] ?? item.area,
            ].join(' '),
          );
          if (!haystack.includes(term)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.due_date === b.due_date
          ? a.title.localeCompare(b.title, 'es')
          : a.due_date.localeCompare(b.due_date),
      );
  }, [allItems, area, status, responsible, from, to, search]);

  const monthItems = useMemo(
    () => filteredItems.filter((item) => monthOf(item.due_date) === month),
    [filteredItems, month],
  );
  const yearItemsByMonth = useMemo(() => {
    const map = new Map<number, ComplianceInstance[]>();
    for (let m = 1; m <= 12; m += 1) map.set(m, []);
    for (const item of filteredItems) {
      map.get(monthOf(item.due_date))?.push(item);
    }
    return map;
  }, [filteredItems]);

  const activeFilterCount = [area, status, search, responsible, from, to].filter(
    Boolean,
  ).length;

  const updateParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const changeYear = (nextYear: number) => {
    setYear(nextYear);
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    next.delete('month');
    setSearchParams(next, { replace: true });
  };

  const applySearch = () => updateParams({ q: searchDraft.trim() || null });

  const clearFilters = () => {
    setSearchDraft('');
    const next = new URLSearchParams(searchParams);
    for (const key of [
      'area',
      'status',
      'q',
      'responsible_user_id',
      'from',
      'to',
    ]) {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const stepMonth = (delta: number) => {
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    if (nextYear !== year) setYear(nextYear);
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    next.set('month', String(nextMonth));
    next.set('view', 'month');
    setSearchParams(next, { replace: true });
  };

  const openTaskModal = (dueDate?: string) => {
    setTaskDraft({
      ...emptyTaskDraft(year),
      due_date: dueDate ?? defaultDueDateForYear(year),
    });
    setTaskError(null);
    setTaskNotice(null);
    setTaskOpen(true);
  };

  async function handleCreateTask(event: React.FormEvent) {
    event.preventDefault();
    setTaskError(null);
    setTaskNotice(null);
    if (taskDraft.title.trim().length < 3) {
      setTaskError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    if (!taskDraft.due_date) {
      setTaskError('Selecciona la fecha de vencimiento.');
      return;
    }
    const payload: CreateComplianceInstanceInput = {
      title: taskDraft.title.trim(),
      area: taskDraft.area,
      category: taskDraft.category.trim() || 'Tarea manual',
      due_date: taskDraft.due_date,
      description: taskDraft.description.trim() || null,
      evidence_hint: taskDraft.evidence_hint.trim() || null,
      steps: taskDraft.stepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20),
      responsible_name: taskDraft.responsible_name.trim() || null,
      responsible_user_id: taskDraft.responsible_user_id || null,
      responsible_employee_id: taskDraft.responsible_employee_id || null,
      notes: taskDraft.notes.trim() || null,
    };
    try {
      const created = await createTask(payload).unwrap();
      setTaskOpen(false);
      setTaskNotice(
        `Tarea «${created.instance.title}» creada para el ${formatDateOnly(created.instance.due_date)}.`,
      );
      if (Number(created.instance.year) !== year) {
        changeYear(Number(created.instance.year));
      } else {
        void query.refetch();
      }
    } catch (createError) {
      setTaskError(
        queryErrorMessage(createError, 'No se pudo crear la tarea en el calendario.'),
      );
    }
  }

  const error = query.isError
    ? queryErrorMessage(
        query.error,
        'No se pudieron cargar las obligaciones del calendario.',
      )
    : null;

  return (
    <section className="compliance-page" aria-labelledby="compliance-calendar-title">
      <CompliancePageHeader
        title="Calendario de obligaciones"
        description="Visualiza por mes, por vigencia o en lista las obligaciones legales. Los filtros quedan guardados en la URL para compartir la vista."
        year={year}
        onYearChange={changeYear}
        showNav={!hideNav}
        actions={
          <>
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => openTaskModal()}
              >
                Nueva tarea
              </button>
            )}
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                downloadComplianceCsv(
                  `calendario-cumplimiento-${year}.csv`,
                  filteredItems,
                )
              }
              disabled={filteredItems.length === 0}
            >
              Exportar CSV
            </button>
            <button
              type="button"
              className={
                canManage
                  ? 'button button--ghost button--small'
                  : 'button button--primary button--small'
              }
              onClick={() =>
                downloadComplianceIcs(
                  `calendario-cumplimiento-${year}.ics`,
                  filteredItems,
                )
              }
              disabled={filteredItems.length === 0}
            >
              Descargar .ics
            </button>
          </>
        }
      />

      <div id="compliance-calendar-title" className="sr-only">
        Calendario de obligaciones {year}
      </div>

      {context?.read_only && (
        <Alert tone="info">
          Modo solo lectura: puedes consultar y exportar el calendario, pero no
          modificar obligaciones.
        </Alert>
      )}
      {taskNotice && (
        <Alert tone="success" onClose={() => setTaskNotice(null)}>
          {taskNotice}
        </Alert>
      )}

      <section className="panel compliance-panel compliance-filter-panel" aria-label="Filtros del calendario">
        <div className="compliance-toolbar">
          <div className="compliance-view-switch" role="group" aria-label="Vista del calendario">
            {(
              [
                ['month', 'Mes'],
                ['year', 'Año'],
                ['list', 'Lista'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`compliance-view-button${
                  view === value ? ' compliance-view-button--active' : ''
                }`}
                aria-pressed={view === value}
                onClick={() => updateParams({ view: value })}
              >
                {label}
              </button>
            ))}
          </div>

          <form
            className="compliance-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              applySearch();
            }}
          >
            <label className="field field--compact">
              <span>Buscar</span>
              <input
                className="input input--compact"
                type="search"
                value={searchDraft}
                placeholder="Obligación, norma o responsable…"
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </label>
            <button type="submit" className="button button--ghost button--small">
              Buscar
            </button>
          </form>
        </div>

        <div className="form-grid compliance-filter-grid">
          <label className="field field--compact">
            <span>Área</span>
            <select
              className="input input--compact"
              value={area}
              onChange={(event) =>
                updateParams({ area: event.target.value || null })
              }
            >
              <option value="">Todas las áreas</option>
              {AREA_ORDER.map((value) => (
                <option key={value} value={value}>
                  {AREA_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input input--compact"
              value={status}
              onChange={(event) =>
                updateParams({ status: event.target.value || null })
              }
            >
              <option value="">Todos los estados</option>
              {STATUS_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Responsable</span>
            <select
              className="input input--compact"
              value={responsible}
              onChange={(event) =>
                updateParams({
                  responsible_user_id: event.target.value || null,
                })
              }
            >
              <option value="">Todos los responsables</option>
              {responsibleOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Desde</span>
            <input
              className="input input--compact"
              type="date"
              value={from}
              onChange={(event) =>
                updateParams({ from: event.target.value || null })
              }
            />
          </label>
          <label className="field field--compact">
            <span>Hasta</span>
            <input
              className="input input--compact"
              type="date"
              value={to}
              onChange={(event) =>
                updateParams({ to: event.target.value || null })
              }
            />
          </label>
          <div className="compliance-filter-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={clearFilters}
              disabled={activeFilterCount === 0}
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        <div className="compliance-filter-status" role="status">
          <span>
            {filteredItems.length} de {allItems.length} obligaciones de {year}
            {activeFilterCount > 0
              ? ` · ${activeFilterCount} filtro${activeFilterCount === 1 ? '' : 's'} activo${activeFilterCount === 1 ? '' : 's'}`
              : ''}
          </span>
          {activeFilterCount > 0 && (
            <span className="compliance-active-filters">
              {area && (
                <span className="chip">{AREA_SHORT_LABELS[area]}</span>
              )}
              {status && (
                <span className="chip">{STATUS_LABELS[status]}</span>
              )}
              {search && <span className="chip">“{search}”</span>}
              {from && <span className="chip">Desde {from}</span>}
              {to && <span className="chip">Hasta {to}</span>}
            </span>
          )}
        </div>
      </section>

      {error && (
        <Alert tone="error" title="No se pudo cargar el calendario">
          <p>{error}</p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void query.refetch()}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {query.isLoading ? (
        <div className="compliance-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Cargando obligaciones…
        </div>
      ) : !query.isError && allItems.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            ▦
          </span>
          <h3>No hay obligaciones materializadas para {year}</h3>
          <p>
            El motor de cumplimiento crea las obligaciones al consultar la
            vigencia. Si no aparecen, revisa que la migración del motor esté
            aplicada y vuelve a intentar.
          </p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void query.refetch()}
          >
            Volver a consultar
          </button>
        </div>
      ) : !query.isError ? (
        <>
          {view === 'month' && (
            <section
              className="panel compliance-panel compliance-calendar-panel"
              aria-labelledby="compliance-month-title"
            >
              <div className="compliance-month-head">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => stepMonth(-1)}
                  aria-label="Mes anterior"
                >
                  ← Anterior
                </button>
                <div>
                  <h2 id="compliance-month-title">
                    {MONTH_NAMES[month - 1]} de {year}
                  </h2>
                  <p className="table-secondary">
                    {monthItems.length} obligación
                    {monthItems.length === 1 ? '' : 'es'} en el mes
                  </p>
                </div>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => stepMonth(1)}
                  aria-label="Mes siguiente"
                >
                  Siguiente →
                </button>
              </div>

              {monthItems.length === 0 ? (
                <Alert tone="info">
                  No hay obligaciones en {MONTH_NAMES[month - 1]} de {year} con
                  los filtros actuales.{' '}
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      className="link-button"
                      onClick={clearFilters}
                    >
                      Limpiar filtros
                    </button>
                  )}
                </Alert>
              ) : null}

              <MonthCalendar
                year={year}
                month={month}
                items={monthItems}
                onAddOnDate={canManage ? openTaskModal : undefined}
              />
            </section>
          )}

          {view === 'year' && (
            <section
              className="compliance-year-grid"
              aria-label={`Resumen mensual de obligaciones ${year}`}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map(
                (monthNumber) => {
                  const items = yearItemsByMonth.get(monthNumber) ?? [];
                  const done = items.filter((item) =>
                    ['done', 'not_applicable'].includes(item.effective_status),
                  ).length;
                  const completion = items.length
                    ? Math.round((done / items.length) * 100)
                    : 0;
                  return (
                    <article
                      key={monthNumber}
                      className="panel compliance-month-card"
                    >
                      <div className="compliance-month-card__head">
                        <button
                          type="button"
                          className="link-button compliance-month-card__title"
                          onClick={() =>
                            updateParams({
                              view: 'month',
                              month: String(monthNumber),
                            })
                          }
                        >
                          {MONTH_NAMES[monthNumber - 1]}
                        </button>
                        <span className="count-pill">{items.length}</span>
                      </div>
                      <div className="table-secondary">
                        {items.length > 0
                          ? `${done} resueltas · ${formatPercent(completion)}`
                          : 'Sin obligaciones'}
                      </div>
                      {items.length > 0 && (
                        <div
                          className="compliance-progress compliance-progress--thin"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={completion}
                          aria-label={`Avance de ${MONTH_NAMES[monthNumber - 1]}`}
                        >
                          <span style={{ width: `${completion}%` }} />
                        </div>
                      )}
                      <ul className="compliance-month-card__list">
                        {items.slice(0, 3).map((item) => (
                          <li key={item.id}>
                            <Link
                              to={`/app/cumplimiento?obligacion=${item.id}`}
                              className="compliance-inline-link"
                            >
                              {item.title}
                            </Link>
                          </li>
                        ))}
                        {items.length > 3 && (
                          <li className="table-secondary">
                            +{items.length - 3} más
                          </li>
                        )}
                      </ul>
                    </article>
                  );
                },
              )}
            </section>
          )}

          {view === 'list' && (
            <section
              className="panel compliance-panel"
              aria-labelledby="compliance-list-title"
            >
              <div className="panel-header">
                <div>
                  <h2 id="compliance-list-title">Lista de obligaciones</h2>
                  <p>
                    Ordenadas por fecha de vencimiento. Selecciona una para ver
                    el detalle, cargar evidencias o actualizar su estado.
                  </p>
                </div>
                <span className="count-pill">
                  {filteredItems.length} resultado
                  {filteredItems.length === 1 ? '' : 's'}
                </span>
              </div>
              {filteredItems.length === 0 ? (
                <div className="empty-state empty-state--compact">
                  <h3>Sin resultados</h3>
                  <p>
                    Ninguna obligación coincide con los filtros seleccionados.
                  </p>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={clearFilters}
                  >
                    Limpiar filtros
                  </button>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table compliance-table">
                    <thead>
                      <tr>
                        <th>Obligación</th>
                        <th>Área</th>
                        <th>Vence</th>
                        <th>Estado</th>
                        <th>Responsable</th>
                        <th className="table-number">Evidencias</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <Link
                              to={`/app/cumplimiento?obligacion=${item.id}`}
                              className="table-primary compliance-item-link"
                            >
                              {item.title}
                            </Link>
                            <div className="table-secondary">
                              {item.legal_norm ?? item.category ?? 'Sin norma asociada'}
                            </div>
                          </td>
                          <td>{AREA_SHORT_LABELS[item.area] ?? item.area}</td>
                          <td>
                            <div>{formatDateOnly(item.due_date)}</div>
                            <div className="table-secondary">
                              {MONTH_SHORT_NAMES[monthOf(item.due_date) - 1]} {dayOf(item.due_date)}
                            </div>
                          </td>
                          <td>
                            <span className={STATUS_CLASSES[item.effective_status]}>
                              {STATUS_LABELS[item.effective_status]}
                            </span>
                          </td>
                          <td>{item.responsible_name ?? 'Sin asignar'}</td>
                          <td className="table-number">{item.evidence_count}</td>
                          <td>
                            <Link
                              to={`/app/cumplimiento?obligacion=${item.id}`}
                              className="button button--ghost button--small"
                              aria-label={`Abrir detalle de ${item.title}`}
                            >
                              Ver detalle
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <p className="compliance-footnote">
            {pct(
              filteredItems.filter((item) => item.status === 'done').length,
              Math.max(
                1,
                filteredItems.filter((item) => item.status !== 'not_applicable')
                  .length,
              ),
            )}
            % de las obligaciones filtradas están cumplidas. Las fechas y
            estados efectivos se calculan en el servidor.
          </p>
        </>
      ) : null}

      <FullScreenView
        open={taskOpen}
        title="Nueva tarea en el calendario"
        eyebrow={`Cumplimiento anual · ${year}`}
        onClose={() => setTaskOpen(false)}
      >
        <form className="form-section compliance-task-form" onSubmit={handleCreateTask}>
          <div className="form-section-heading">
            <div>
              <span className="module-chip">Tarea manual</span>
              <h3>Agrega una actividad propia al calendario</h3>
              <p>
                Úsala para tareas de administración del SG-SST que no estén
                cubiertas por las plantillas o fuentes automáticas: reuniones
                extraordinarias, jornadas, visitas, campañas o compromisos.
                Queda registrada como obligación de la vigencia y recibe alertas.
              </p>
            </div>
          </div>

          {taskError && (
            <Alert tone="error" onClose={() => setTaskError(null)}>
              {taskError}
            </Alert>
          )}

          <div className="form-grid form-grid--two">
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Título de la tarea *</span>
              <input
                className="input"
                value={taskDraft.title}
                maxLength={240}
                onChange={(event) =>
                  setTaskDraft((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Ej. Jornada de vacunación contra influenza"
              />
            </label>
            <label className="field">
              <span>Área *</span>
              <select
                className="input"
                value={taskDraft.area}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    area: event.target.value as ComplianceArea,
                  }))
                }
              >
                {AREA_ORDER.map((value) => (
                  <option key={value} value={value}>
                    {AREA_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Categoría</span>
              <input
                className="input"
                value={taskDraft.category}
                maxLength={120}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    category: event.target.value,
                  }))
                }
                placeholder="Ej. Inspecciones, Capacitación, Campaña"
              />
            </label>
            <label className="field">
              <span>Fecha de vencimiento *</span>
              <input
                className="input"
                type="date"
                value={taskDraft.due_date}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    due_date: event.target.value,
                  }))
                }
              />
              <span className="form-note">
                Si cambias a otro año, el calendario abrirá esa vigencia al guardar.
              </span>
            </label>
            <label className="field">
              <span>Responsable (nombre visible)</span>
              <input
                className="input"
                value={taskDraft.responsible_name}
                maxLength={240}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    responsible_name: event.target.value,
                  }))
                }
                placeholder="Ej. Coordinación SST"
              />
            </label>
            {permissions.includes('employee.read') && (
              <label className="field">
                <span>Colaborador responsable</span>
                <select
                  className="input"
                  value={taskDraft.responsible_employee_id}
                  disabled={employeesQuery.isLoading}
                  onChange={(event) => {
                    const value = event.target.value;
                    const employee = employees.find((item) => item.id === value);
                    setTaskDraft((prev) => ({
                      ...prev,
                      responsible_employee_id: value,
                      responsible_name:
                        employee
                          ? `${employee.first_name} ${employee.last_name ?? ''}`.trim()
                          : prev.responsible_name,
                    }));
                  }}
                >
                  <option value="">Sin colaborador asignado</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name ?? ''} ·{' '}
                      {employee.document_number}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {permissions.includes('membership.read') && (
              <label className="field">
                <span>Usuario responsable</span>
                <select
                  className="input"
                  value={taskDraft.responsible_user_id}
                  disabled={usersQuery.isLoading}
                  onChange={(event) => {
                    const value = event.target.value;
                    const user = users.find((item) => item.user_id === value);
                    setTaskDraft((prev) => ({
                      ...prev,
                      responsible_user_id: value,
                      responsible_name:
                        user && !prev.responsible_employee_id
                          ? user.full_name
                          : prev.responsible_name,
                    }));
                  }}
                >
                  <option value="">Sin usuario asignado</option>
                  {users.map((user) => (
                    <option key={user.membership_id} value={user.user_id ?? ''}>
                      {user.full_name} · {user.email}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Descripción</span>
              <textarea
                className="input"
                rows={2}
                value={taskDraft.description}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    description: event.target.value,
                  }))
                }
                placeholder="Contexto, alcance y resultado esperado de la tarea."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Pasos sugeridos (uno por línea)</span>
              <textarea
                className="input"
                rows={3}
                value={taskDraft.stepsText}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    stepsText: event.target.value,
                  }))
                }
                placeholder={'Convoca a los responsables…\nEjecuta la actividad…\nAdjunta la evidencia…'}
              />
            </label>
            <label className="field">
              <span>Evidencia esperada</span>
              <input
                className="input"
                value={taskDraft.evidence_hint}
                maxLength={1000}
                onChange={(event) =>
                  setTaskDraft((prev) => ({
                    ...prev,
                    evidence_hint: event.target.value,
                  }))
                }
                placeholder="Ej. Acta firmada, listado de asistencia o soporte fotográfico."
              />
            </label>
            <label className="field">
              <span>Notas de seguimiento</span>
              <input
                className="input"
                value={taskDraft.notes}
                maxLength={4000}
                onChange={(event) =>
                  setTaskDraft((prev) => ({ ...prev, notes: event.target.value }))
                }
                placeholder="Opcional"
              />
            </label>
          </div>

          <div className="compliance-step-actions">
            <span className="table-secondary">
              La tarea se guarda como obligación manual de {taskDraft.due_date.slice(0, 4) || year}.
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setTaskOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={createTaskState.isLoading}
              >
                {createTaskState.isLoading ? 'Creando tarea…' : 'Crear tarea'}
              </button>
            </div>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
