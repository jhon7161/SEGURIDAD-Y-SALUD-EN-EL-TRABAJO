import { useEffect, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useGetEppReturnContextQuery,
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
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function EmployeeTerminationDialog({
  open,
  employee,
  onClose,
  onSuccess,
}: EmployeeTerminationDialogProps) {
  const [terminate, { isLoading }] = useTerminateEmployeeMutation();
  const { data: eppReturns } = useGetEppReturnContextQuery(
    employee?.id ?? '',
    { skip: !open || !employee },
  );
  const pendingUniforms = eppReturns?.outstanding ?? [];
  const [date, setDate] = useState(today());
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
        {pendingUniforms.length > 0 && (
          <Alert tone="warning" title="EPP uniforme pendiente de devolución">
            {pendingUniforms.length} EPP uniforme(s) pendiente(s):{' '}
            {pendingUniforms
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
            disabled={isLoading}
          >
            {isLoading ? 'Registrando…' : 'Confirmar egreso'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
