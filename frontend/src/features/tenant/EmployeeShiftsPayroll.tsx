import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { formatDate } from '../../lib/format';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetMyPayrollQuery,
  useGetMyShiftBoardQuery,
  type ShiftGridCode,
} from '../api/tenantApi';

const GRID_CODE_LABELS: Record<ShiftGridCode, string> = {
  M: 'Mañana',
  T: 'Tarde',
  N: 'Noche',
  ADM: 'Administrativo',
  L: 'Libre',
  A: 'Adicional',
  I: 'Incapacidad',
  LIC: 'Licencia',
  VAC: 'Vacaciones',
  PER: 'Permiso',
};

const GRID_CODE_CLASSES: Record<ShiftGridCode, string> = {
  M: 'shift-grid-cell--morning',
  T: 'shift-grid-cell--afternoon',
  N: 'shift-grid-cell--night',
  ADM: 'shift-grid-cell--admin',
  L: 'shift-grid-cell--free',
  A: 'shift-grid-cell--additional',
  I: 'shift-grid-cell--incapacity',
  LIC: 'shift-grid-cell--leave',
  VAC: 'shift-grid-cell--vacation',
  PER: 'shift-grid-cell--permit',
};

const SHIFT_CODE_ORDER: ShiftGridCode[] = [
  'M',
  'T',
  'N',
  'ADM',
  'L',
  'A',
  'I',
  'LIC',
  'VAC',
  'PER',
];

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function monthLabel(value: string): string {
  const [year, month] = value.split('-').map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function EmployeeShiftBoardSection({ enabled }: { enabled: boolean }) {
  const [month, setMonth] = useState(currentMonth);
  const { data, isLoading, isError, error } = useGetMyShiftBoardQuery(
    { month: month || undefined },
    { skip: !enabled },
  );

  if (!enabled) return null;

  if (isLoading) {
    return (
      <section className="panel" aria-labelledby="my-shifts-title">
        <div className="table-loading">
          <span className="spinner" aria-hidden="true" />
          Cargando turnos…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel" aria-labelledby="my-shifts-title">
        <div className="panel-header">
          <div>
            <span className="module-chip">Turnos</span>
            <h2 id="my-shifts-title">Mi cuadro de turnos</h2>
          </div>
        </div>
        <div style={{ padding: '0 16px 16px' }}>
          <Alert tone="error">
            {queryErrorMessage(error, 'No se pudo cargar tu cuadro de turnos.')}
          </Alert>
        </div>
      </section>
    );
  }

  const scopeMessage =
    data.scope === 'own_month'
      ? 'Ves únicamente tus turnos del mes actual.'
      : data.scope === 'area_month'
        ? 'Ves todo el cuadro de tu área para el mes actual.'
        : 'Ves todo el cuadro de tu área y puedes consultar otros meses.';
  const selectedMonth = data.can_select_month ? month : data.month;

  return (
    <section className="panel" aria-labelledby="my-shifts-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">Turnos</span>
          <h2 id="my-shifts-title">Mi cuadro de turnos</h2>
          <p>
            {scopeMessage}
            {data.area_name ? ` Área: ${data.area_name}.` : ''}
          </p>
        </div>
        {data.can_select_month ? (
          <label className="field">
            <span>Mes</span>
            <input
              className="input"
              type="month"
              value={selectedMonth}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
        ) : (
          <span className="count-pill">{monthLabel(data.month)}</span>
        )}
      </div>

      <div className="shift-grid-legend">
        {SHIFT_CODE_ORDER.map((code) => (
          <span key={code} className="shift-grid-legend-item">
            <span
              className={`shift-grid-legend-swatch ${GRID_CODE_CLASSES[code]}`}
            >
              {code}
            </span>
            {GRID_CODE_LABELS[code]}
          </span>
        ))}
        <span className="shift-grid-legend-note">
          Si hay turno normal y adicional el mismo día se muestran los dos.
        </span>
      </div>

      <div className="table-wrap shift-grid-wrap">
        <table className="data-table shift-grid-table">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Grupo</th>
              {data.days.map((day) => (
                <th key={day} title={day}>
                  {day.slice(8, 10)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.employee_id}>
                <td>
                  <div className="table-primary">{row.employee_name}</div>
                  <div className="table-secondary">
                    {row.position_name ?? 'Sin cargo'}
                  </div>
                </td>
                <td>{row.group_code ?? '—'}</td>
                {row.cells.map((cell) => {
                  const codes = cell.codes ?? [cell.code];
                  return (
                    <td
                      key={cell.date}
                      className={`shift-grid-cell${
                        cell.holiday ? ' shift-grid-cell--holiday' : ''
                      }`}
                      title={`${cell.date} · ${codes
                        .map((code) => GRID_CODE_LABELS[code])
                        .join(' + ')}`}
                    >
                      <span className="shift-grid-cell-codes">
                        {codes.map((code) => (
                          <span
                            key={`${cell.date}-${code}`}
                            className={`shift-grid-chip ${GRID_CODE_CLASSES[code]}`}
                          >
                            {code}
                          </span>
                        ))}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr>
                <td colSpan={data.days.length + 2} className="table-empty">
                  No hay turnos ni novedades en este mes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EmployeePayrollSection({ enabled }: { enabled: boolean }) {
  const [month, setMonth] = useState(currentMonth);
  const { data, isLoading, isError, error } = useGetMyPayrollQuery(
    { month: month || undefined },
    { skip: !enabled },
  );

  if (!enabled) return null;

  if (isLoading) {
    return (
      <section className="panel" aria-labelledby="my-payroll-title">
        <div className="table-loading">
          <span className="spinner" aria-hidden="true" />
          Cargando nómina…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel" aria-labelledby="my-payroll-title">
        <div className="panel-header">
          <div>
            <span className="module-chip">Nómina</span>
            <h2 id="my-payroll-title">Mi nómina</h2>
          </div>
        </div>
        <div style={{ padding: '0 16px 16px' }}>
          <Alert tone="error">
            {queryErrorMessage(error, 'No se pudo cargar tu nómina.')}
          </Alert>
        </div>
      </section>
    );
  }

  const items = data.items ?? [];

  return (
    <section className="panel" aria-labelledby="my-payroll-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">Nómina</span>
          <h2 id="my-payroll-title">Mi nómina</h2>
          <p>
            Solo ves tus propios valores. La estimación se calcula con tus turnos
            y novedades del mes.
          </p>
        </div>
        <label className="field">
          <span>Mes</span>
          <input
            className="input"
            type="month"
            value={month || data.month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
      </div>

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Turnos</span>
          <strong className="stat-value">{data.totals.shifts}</strong>
          <span className="stat-hint">{data.totals.hours} horas</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Salario base</span>
          <strong className="stat-value">
            {formatMoney(data.employee.salary ?? 0)}
          </strong>
          <span className="stat-hint">{monthLabel(data.month)}</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Auxilio de transporte</span>
          <strong className="stat-value">
            {formatMoney(data.totals.transport_allowance)}
          </strong>
          <span className="stat-hint">Solo turnos que generan desplazamiento</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Total estimado</span>
          <strong className="stat-value">
            {formatMoney(data.totals.estimated_pay)}
          </strong>
          <span className="stat-hint">Salario proporcional + auxilio</span>
        </article>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Turno / novedad</th>
              <th>Horario</th>
              <th>Horas</th>
              <th>Ordinario</th>
              <th>Extra</th>
              <th>Auxilio</th>
              <th>Total estimado</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{formatDate(item.shift_date)}</td>
                <td>
                  <div className="table-primary">
                    {item.template_name ?? item.status}
                  </div>
                  {item.is_estimated_absence && (
                    <div className="table-secondary">
                      Novedad aprobada sin turno programado
                    </div>
                  )}
                </td>
                <td>
                  {item.start_time} - {item.end_time}
                </td>
                <td>{item.hours}</td>
                <td>
                  {formatMoney(
                    item.absence
                      ? item.estimated_pay - item.transport_allowance
                      : item.ordinary_pay,
                  )}
                </td>
                <td>{formatMoney(item.extra_pay)}</td>
                <td>{formatMoney(item.transport_allowance)}</td>
                <td>{formatMoney(item.estimated_pay)}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className="table-empty">
                  No hay turnos ni novedades registradas en este mes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="form-note" style={{ padding: '0 16px 16px' }}>
        Los valores son una estimación informativa según los turnos y la
        configuración de nómina de la empresa; no reemplazan la nómina oficial.
      </p>
    </section>
  );
}
