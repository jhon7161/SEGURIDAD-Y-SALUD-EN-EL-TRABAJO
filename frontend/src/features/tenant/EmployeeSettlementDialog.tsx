import { Alert } from '../../components/Alert';
import { Modal } from '../../components/Modal';
import { useGetEmployeeSettlementQuery } from '../api/tenantApi';

interface EmployeeSettlementDialogProps {
  open: boolean;
  employeeId: string;
  employeeName?: string;
  month: string;
  areaId?: string;
  onClose: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programado',
  worked: 'Trabajado',
  incapacidad: 'Incapacidad',
  licencia: 'Licencia',
  vacaciones: 'Vacaciones',
  permiso: 'Permiso',
  canceled: 'Cancelado',
};

const PAYMENT_RULE_LABELS: Record<string, string> = {
  eps_66: 'EPS según periodo',
  eps_50: 'EPS 50%',
  arl_100: 'ARL 100%',
  license_100: 'Licencia 100%',
  license_unpaid: 'Licencia no remunerada',
};

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: '2-digit',
  }).format(date);
}

function formatMonth(value: string) {
  const date = new Date(`${value}-01T00:00:00`);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function EmployeeSettlementDialog({
  open,
  employeeId,
  employeeName,
  month,
  areaId,
  onClose,
}: EmployeeSettlementDialogProps) {
  const { data, isLoading, isError } = useGetEmployeeSettlementQuery(
    { employee_id: employeeId, month, area_id: areaId },
    { skip: !open || !employeeId },
  );

  const totals = data?.totals;
  const employee = data?.employee;
  const title = employee?.name ?? employeeName ?? 'Liquidación del trabajador';

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      eyebrow="Nómina · Liquidación individual"
      title={title}
    >
      {isLoading && (
        <p className="table-secondary">Calculando la liquidación del mes…</p>
      )}
      {isError && (
        <Alert tone="error">
          No se pudo cargar la liquidación del trabajador.
        </Alert>
      )}
      {data && (
        <div className="settlement-dialog">
          <div className="settlement-dialog__meta">
            <div>
              <span className="settlement-dialog__label">Periodo</span>
              <strong>{formatMonth(data.month)}</strong>
            </div>
            <div>
              <span className="settlement-dialog__label">Área</span>
              <strong>{employee?.area_name ?? 'Sin área'}</strong>
            </div>
            <div>
              <span className="settlement-dialog__label">Grupo</span>
              <strong>{employee?.group_name ?? 'Sin grupo'}</strong>
            </div>
            <div>
              <span className="settlement-dialog__label">Documento</span>
              <strong>
                {employee?.document_type} {employee?.document_number}
              </strong>
            </div>
            <div>
              <span className="settlement-dialog__label">Salario base</span>
              <strong>{formatMoney(employee?.salary ?? 0)}</strong>
            </div>
          </div>

          <div className="stats-grid settlement-dialog__stats">
            <article className="stat-card stat-card--module">
              <span className="stat-label">Total estimado</span>
              <strong className="stat-value">
                {formatMoney(totals?.estimated_pay ?? 0)}
              </strong>
              <span className="stat-hint">Salario + recargos + auxilio</span>
            </article>
            <article className="stat-card stat-card--module">
              <span className="stat-label">Horas liquidadas</span>
              <strong className="stat-value">{totals?.hours ?? 0}</strong>
              <span className="stat-hint">
                {totals?.day_hours ?? 0} diurnas · {totals?.night_hours ?? 0}{' '}
                nocturnas
              </span>
            </article>
            <article className="stat-card stat-card--module">
              <span className="stat-label">Auxilio de transporte</span>
              <strong className="stat-value">
                {formatMoney(totals?.transport_allowance ?? 0)}
              </strong>
              <span className="stat-hint">Según turnos del periodo</span>
            </article>
            <article className="stat-card stat-card--accent">
              <span className="stat-label">Novedades</span>
              <strong className="stat-value">
                {totals?.absences ?? 0}
              </strong>
              <span className="stat-hint">
                {totals?.absence_days ?? 0} días aprobados
              </span>
            </article>
          </div>

          {data.absences.length > 0 && (
            <div className="settlement-dialog__section">
              <h3>Novedades aprobadas del periodo</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Novedad</th>
                      <th>Periodo</th>
                      <th>Días</th>
                      <th>Regla</th>
                      <th>% pago</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.absences.map((absence) => (
                      <tr key={absence.id}>
                        <td>{STATUS_LABELS[absence.request_type] ?? absence.request_type}</td>
                        <td>
                          {absence.start_date}
                          {absence.end_date
                            ? ` → ${absence.end_date}`
                            : ''}
                        </td>
                        <td>{absence.days}</td>
                        <td>
                          {absence.payment_rule
                            ? (PAYMENT_RULE_LABELS[absence.payment_rule] ??
                              absence.payment_rule)
                            : 'Según periodo'}
                        </td>
                        <td>{absence.payment_percentage ?? '—'}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="settlement-dialog__section">
            <h3>Detalle de turnos liquidados</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Turno</th>
                    <th>Horas</th>
                    <th>Pago base</th>
                    <th>Extras</th>
                    <th>Auxilio</th>
                    <th>Regla</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="table-primary">
                          {formatDate(item.shift_date)}
                        </div>
                        {item.holiday && (
                          <div className="table-secondary">
                            Dominical o festivo
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">
                          {item.is_estimated_absence
                            ? 'Novedad'
                            : `${item.start_time}–${item.end_time}`}
                        </div>
                        <div className="table-secondary">
                          {item.is_estimated_absence
                            ? `${STATUS_LABELS[item.status] ?? item.status} · sin turno programado`
                            : `${item.template_name ?? (item.is_additional ? 'Turno adicional' : 'Turno')}${item.is_additional ? ' · Adicional' : ''}`}
                        </div>
                      </td>
                      <td>
                        {item.hours}
                        <div className="table-secondary">
                          D {item.day_hours} · N {item.night_hours}
                          {item.extra_hours > 0
                            ? ` · Extra ${item.extra_hours}`
                            : ''}
                        </div>
                      </td>
                      <td>{formatMoney(item.ordinary_pay)}</td>
                      <td>{formatMoney(item.extra_pay)}</td>
                      <td>{formatMoney(item.transport_allowance)}</td>
                      <td>
                        {item.absence
                          ? `${item.payer} · ${item.payment_percentage}%`
                          : item.shift_kind === 'administrativo'
                            ? item.is_additional
                              ? 'Administrativo adicional'
                              : 'Administrativo · sin recargos'
                            : 'Ordinario'}
                        {item.payment_rule && (
                          <div className="table-secondary">
                            {PAYMENT_RULE_LABELS[item.payment_rule] ??
                              item.payment_rule}
                          </div>
                        )}
                      </td>
                      <td>{formatMoney(item.estimated_pay)}</td>
                    </tr>
                  ))}
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={8} className="table-empty">
                        No hay turnos programados en este periodo.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      <strong>Totales</strong>
                    </td>
                    <td>{formatMoney(totals?.ordinary_pay ?? 0)}</td>
                    <td>{formatMoney(totals?.extra_pay ?? 0)}</td>
                    <td>{formatMoney(totals?.transport_allowance ?? 0)}</td>
                    <td />
                    <td>
                      <strong>{formatMoney(totals?.estimated_pay ?? 0)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="field-hint" style={{ marginTop: 10 }}>
              Liquidación estimada con el salario del contrato activo, las horas
              del turno y los porcentajes vigentes de la empresa. Los días de
              novedad sin turno programado se liquidan sobre una jornada de 8
              horas.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
