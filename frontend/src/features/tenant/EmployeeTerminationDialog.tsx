import { useEffect, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useGetEppReturnContextQuery,
  useGetTerminationReviewQuery,
  useTerminateEmployeeMutation,
  type TenantEmployee,
} from '../api/tenantApi';

interface EmployeeTerminationDialogProps {
  open: boolean;
  employee: TenantEmployee | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const REASONS = [
  'Renuncia voluntaria',
  'Terminación con justa causa',
  'Terminación sin justa causa',
  'Fin de contrato',
  'Mutuo acuerdo',
  'Jubilación',
  'Otro',
];

function today(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
}

const examStatus: Record<string, string> = {
  pending: 'Pendiente',
  scheduled: 'Programado',
  performed: 'Realizado',
  pending_result: 'Resultado pendiente',
  finished: 'Finalizado',
};

export function EmployeeTerminationDialog({
  open,
  employee,
  onClose,
  onSuccess,
}: EmployeeTerminationDialogProps) {
  const [terminate, { isLoading }] = useTerminateEmployeeMutation();
  const { currentData: eppReturns, isError: eppError, isFetching: checkingEpp } = useGetEppReturnContextQuery(
    employee?.id ?? '',
    { skip: !open || !employee, refetchOnMountOrArgChange: true },
  );
  const pendingReturns = eppReturns?.outstanding ?? [];
  const [date, setDate] = useState(today());
  const validDate = Boolean(date && date <= today() && (!employee?.hire_date || date >= employee.hire_date));
  const { currentData: review, isFetching: checking, isError: reviewError } =
    useGetTerminationReviewQuery({ id: employee?.id ?? '', date }, {
      skip: !open || !employee || !validDate,
      refetchOnMountOrArgChange: true,
    });
  const [reason, setReason] = useState(REASONS[0]!);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const todayValue = today();
      setDate(
        employee?.hire_date && employee.hire_date > todayValue
          ? employee.hire_date
          : todayValue,
      );
      setReason(REASONS[0]!);
      setNotes('');
      setError(null);
    }
  }, [open, employee]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employee) return;
    setError(null);
    try {
      await terminate({
        id: employee.id,
        body: {
          termination_date: date,
          termination_reason: reason,
          notes: notes.trim() || null,
        },
      }).unwrap();
      onSuccess(
        `${employee.first_name} ${employee.last_name ?? ''} fue desvinculado. Su contrato activo quedó terminado y su acceso a la plataforma fue desactivado, pero la cuenta se conserva para un reingreso.`,
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar el egreso.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Registrar egreso"
      eyebrow={
        employee
          ? `${employee.first_name} ${employee.last_name ?? ''}`.trim()
          : undefined
      }
      onClose={onClose}
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Alert tone="warning" title="Qué ocurre al confirmar">
          Se termina el contrato activo, se registra el egreso y se desactiva el
          acceso del usuario. El colaborador, su historial y su cuenta se
          conservan para un futuro reingreso.
        </Alert>
        <section className="field" aria-label="Revisión de egreso" aria-live="polite">
          <strong>Revisión de egreso</strong>
          {!validDate ? <span>Selecciona una fecha válida entre el ingreso y hoy.</span>
            : checking ? <span>Consultando turnos y seguimiento de SST…</span>
            : reviewError ? <Alert tone="warning">No se pudo consultar el seguimiento. Verifica los pendientes con Nómina y SST.</Alert>
            : review && (
              <>
                {review.shifts === null ? <span>Turnos posteriores al egreso · Sin acceso</span>
                  : review.shifts > 0 ? (
                    <Alert tone="warning" title="Reprogramación pendiente">
                      Turnos programados después del egreso en tus sedes: {review.shifts}.
                      Coordina su reasignación. El egreso no los cancela automáticamente.
                    </Alert>
                  ) : <span>Sin turnos posteriores programados en tus sedes.</span>}
                {review.medical ? (
                  <>
                    <span>Examen de egreso · {review.medical.exam
                      ? examStatus[review.medical.exam] ?? 'Por revisar'
                      : 'Sin registro visible en esta vinculación'}</span>
                    <span>Restricciones activas en la fecha de egreso · {review.medical.restrictions}</span>
                  </>
                ) : <span>Seguimiento médico · Consulta con SST</span>}
              </>
            )}
          {checkingEpp ? <span>Verificando devoluciones de EPP…</span>
            : eppError ? <Alert tone="warning">No se pudo comprobar la devolución de EPP. Consulta con SST.</Alert>
            : eppReturns && !pendingReturns.length && <span>Sin EPP pendientes de devolución.</span>}
        </section>
        {!checkingEpp && !eppError && pendingReturns.length > 0 && (
          <Alert tone="warning" title="EPP pendientes de devolución">
            {' '}
            {pendingReturns
              .map((item) => `${item.name} (${item.pending_quantity})`)
              .join(', ')}
            . El paz y salvo SST se genera en EPP → Devoluciones y paz y salvo
            cuando se registre la devolución.
          </Alert>
        )}
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Fecha de egreso *</span>
            <input
              className="input"
              type="date"
              value={date}
              min={employee?.hire_date ?? undefined}
              max={today()}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Motivo *</span>
            <select
              className="input"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              {REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--span-2">
            <span>Observaciones</span>
            <textarea
              className="input textarea"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Detalle del egreso, acta, liquidación u observaciones."
            />
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={isLoading || !validDate}
          >
            {isLoading ? 'Registrando…' : 'Confirmar egreso'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
