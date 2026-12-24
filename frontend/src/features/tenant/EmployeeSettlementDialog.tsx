import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useAcceptPayrollSettlementMutation,
  useGetEmployeeSettlementQuery,
} from '../api/tenantApi';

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
  soat: 'Caso SOAT',
  calamidad: 'Calamidad',
  vacaciones: 'Vacaciones',
  permiso: 'Permiso',
  canceled: 'Cancelado',
};

const PAYMENT_RULE_LABELS: Record<string, string> = {
  eps_66: 'Incapacidad según periodo',
  eps_50: 'Incapacidad 50%',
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
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError } = useGetEmployeeSettlementQuery(
    { employee_id: employeeId, month, area_id: areaId },
    { skip: !open || !employeeId },
  );
  const [acceptSettlement, { isLoading: accepting }] =
    useAcceptPayrollSettlementMutation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const totals = data?.totals;
  const employee = data?.employee;
  const title = employee?.name ?? employeeName ?? 'Liquidación del trabajador';
  const nightStart = data?.settings.night_start_time.slice(0, 5) ?? '19:00';
  const nightEnd = data?.settings.night_end_time.slice(0, 5) ?? '06:00';
  const nightRange = `${nightStart} a ${nightEnd}`;
  const dayRange = `${nightEnd} a ${nightStart}`;
  const canAccept = Boolean(
    context?.permissions.includes('nm.payroll.manage') && !context.read_only,
  );

  async function handleAccept() {
    if (!data) return;
    if (
      !await confirmAction(
        `¿Aceptar la liquidación de ${title} para ${formatMonth(data.month)}?`,
      )
    ) {
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    try {
      await acceptSettlement({
        employee_id: employeeId,
        month: data.month,
      }).unwrap();
      setActionSuccess('Liquidación aceptada por nómina.');
    } catch (error) {
      setActionError(
        queryErrorMessage(error, 'No se pudo aceptar la liquidación.'),
      );
    }
  }

  return (
    <FullScreenView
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
            <div>
              <span className="settlement-dialog__label">Aceptación de nómina</span>
              <strong>
                {data.acceptance
                  ? `Aceptada por ${
                      data.acceptance.accepted_by_name ?? 'nómina'
                    }`
                  : 'Pendiente'}
              </strong>
              {data.acceptance && (
                <div className="table-secondary">
                  {new Intl.DateTimeFormat('es-CO', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(data.acceptance.accepted_at))}
                </div>
              )}
            </div>
          </div>

          {actionError && (
            <Alert tone="error" onClose={() => setActionError(null)}>
              {actionError}
            </Alert>
          )}
          {actionSuccess && (
            <Alert tone="success" onClose={() => setActionSuccess(null)}>
              {actionSuccess}
            </Alert>
          )}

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

          <div className="settlement-dialog__section">
            <h3>Horas trabajadas y recargos</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th>Horario</th>
                    <th>% recargo</th>
                    <th>Horas</th>
                    <th>Valor recargo</th>
                    <th>Valor liquidado</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Ordinarias diurnas</td>
                    <td>{dayRange}</td>
                    <td>—</td>
                    <td>{totals?.regular_day_hours ?? 0}</td>
                    <td>—</td>
                    <td>{formatMoney(totals?.regular_day_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Ordinarias nocturnas</td>
                    <td>{nightRange}</td>
                    <td>{data.settings.night_surcharge_pct}%</td>
                    <td>{totals?.regular_night_hours ?? 0}</td>
                    <td>{formatMoney(totals?.night_surcharge ?? 0)}</td>
                    <td>{formatMoney(totals?.regular_night_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Festivas / dominicales diurnas</td>
                    <td>{dayRange}</td>
                    <td>{data.settings.sunday_day_pct}%</td>
                    <td>{totals?.holiday_day_hours ?? 0}</td>
                    <td>{formatMoney(totals?.holiday_day_surcharge ?? 0)}</td>
                    <td>{formatMoney(totals?.holiday_day_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Festivas / dominicales nocturnas</td>
                    <td>{nightRange}</td>
                    <td>{data.settings.sunday_night_pct}%</td>
                    <td>{totals?.holiday_night_hours ?? 0}</td>
                    <td>{formatMoney(totals?.holiday_night_surcharge ?? 0)}</td>
                    <td>{formatMoney(totals?.holiday_night_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Novedades liquidadas</td>
                    <td>—</td>
                    <td>—</td>
                    <td>
                      {totals?.absence_days ?? 0}{' '}
                      {(totals?.absence_days ?? 0) === 1 ? 'día' : 'días'}
                    </td>
                    <td>—</td>
                    <td>{formatMoney(totals?.absence_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Extras diurnas</td>
                    <td>{dayRange}</td>
                    <td>{data.settings.extra_day_pct}%</td>
                    <td>{totals?.extra_regular_day_hours ?? 0}</td>
                    <td>
                      {formatMoney(totals?.extra_regular_day_surcharge ?? 0)}
                    </td>
                    <td>{formatMoney(totals?.extra_regular_day_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Extras nocturnas</td>
                    <td>{nightRange}</td>
                    <td>{data.settings.extra_night_pct}%</td>
                    <td>{totals?.extra_regular_night_hours ?? 0}</td>
                    <td>
                      {formatMoney(totals?.extra_regular_night_surcharge ?? 0)}
                    </td>
                    <td>{formatMoney(totals?.extra_regular_night_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Extras festivas diurnas</td>
                    <td>{dayRange}</td>
                    <td>{data.settings.extra_sunday_day_pct}%</td>
                    <td>{totals?.extra_holiday_day_hours ?? 0}</td>
                    <td>
                      {formatMoney(totals?.extra_holiday_day_surcharge ?? 0)}
                    </td>
                    <td>{formatMoney(totals?.extra_holiday_day_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Extras festivas nocturnas</td>
                    <td>{nightRange}</td>
                    <td>{data.settings.extra_sunday_night_pct}%</td>
                    <td>{totals?.extra_holiday_night_hours ?? 0}</td>
                    <td>
                      {formatMoney(totals?.extra_holiday_night_surcharge ?? 0)}
                    </td>
                    <td>{formatMoney(totals?.extra_holiday_night_pay ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Auxilio de transporte</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>{formatMoney(totals?.transport_allowance ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Total estimado</strong>
                    </td>
                    <td>—</td>
                    <td>—</td>
                    <td>{totals?.hours ?? 0}</td>
                    <td>
                      {formatMoney(
                        (totals?.night_surcharge ?? 0) +
                          (totals?.holiday_surcharge ?? 0) +
                          (totals?.extra_regular_day_surcharge ?? 0) +
                          (totals?.extra_regular_night_surcharge ?? 0) +
                          (totals?.extra_holiday_day_surcharge ?? 0) +
                          (totals?.extra_holiday_night_surcharge ?? 0),
                      )}
                    </td>
                    <td>
                      <strong>{formatMoney(totals?.estimated_pay ?? 0)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="field-hint" style={{ marginTop: 10 }}>
              El porcentaje y el horario corresponden a la configuración de
              recargos de la empresa. “Valor recargo” es el valor adicional y
              “Valor liquidado” incluye el salario base más el recargo.
            </p>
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
                    <th>Pago ordinario</th>
                    <th>Recargos ordinarios</th>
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
                          Ordinarias: D {item.regular_day_hours} · N{' '}
                          {item.regular_night_hours}
                        </div>
                        <div className="table-secondary">
                          Festivas: D {item.holiday_day_hours} · N{' '}
                          {item.holiday_night_hours}
                        </div>
                        <div className="table-secondary">
                          Extras: D {item.extra_day_hours} · N{' '}
                          {item.extra_night_hours}
                        </div>
                      </td>
                      <td>
                        {formatMoney(
                          item.absence
                            ? item.estimated_pay - item.transport_allowance
                            : item.ordinary_pay,
                        )}
                      </td>
                      <td>
                        {formatMoney(
                          item.absence
                            ? 0
                            : item.night_surcharge + item.holiday_surcharge,
                        )}
                      </td>
                      <td>{formatMoney(item.extra_pay)}</td>
                      <td>{formatMoney(item.transport_allowance)}</td>
                      <td>
                        {item.absence
                          ? `${item.payment_percentage}%`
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
                      <td colSpan={9} className="table-empty">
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
                    <td>
                      {formatMoney(
                        (totals?.night_surcharge ?? 0) +
                          (totals?.holiday_surcharge ?? 0),
                      )}
                    </td>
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

          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={onClose}
            >
              Cerrar
            </button>
            {canAccept && (
              <button
                type="button"
                className="button button--primary"
                onClick={() => void handleAccept()}
                disabled={accepting}
              >
                {accepting
                  ? 'Aceptando…'
                  : data.acceptance
                    ? 'Volver a aceptar liquidación'
                    : 'Aceptar liquidación del mes'}
              </button>
            )}
          </div>
        </div>
      )}
    </FullScreenView>
  );
}
