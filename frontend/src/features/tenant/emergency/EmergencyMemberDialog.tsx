import { useEffect, useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyMemberMutation,
  useUpdateEmergencyMemberMutation,
  type EmergencyMember,
  type EmergencyMemberRole,
} from '../../api/tenantApi';

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string | null;
  document_number: string;
}

interface EmergencyMemberDialogProps {
  open: boolean;
  brigadeId: string;
  member: EmergencyMember | null;
  employees: EmployeeOption[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

const ROLE_LABELS: Record<EmergencyMemberRole, string> = {
  jefe_brigada: 'Jefe de brigada',
  subjefe: 'Subjefe',
  coordinador: 'Coordinador',
  brigadista: 'Brigadista',
  suplente: 'Suplente',
};

export function EmergencyMemberDialog({
  open,
  brigadeId,
  member,
  employees,
  onClose,
  onSaved,
}: EmergencyMemberDialogProps) {
  const [createMember, { isLoading: creating }] =
    useCreateEmergencyMemberMutation();
  const [updateMember, { isLoading: updating }] =
    useUpdateEmergencyMemberMutation();
  const [employeeId, setEmployeeId] = useState('');
  const [role, setRole] = useState<EmergencyMemberRole>('brigadista');
  const [hierarchy, setHierarchy] = useState(1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEmployeeId(member?.employee_id ?? '');
    setRole(member?.role ?? 'brigadista');
    setHierarchy(member?.hierarchy_level ?? 1);
    setStartDate(member?.start_date ?? '');
    setEndDate(member?.end_date ?? '');
    setStatus(member?.status ?? 'active');
    setNotes(member?.notes ?? '');
  }, [open, member]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const body = {
      employee_id: employeeId,
      role,
      hierarchy_level: hierarchy,
      start_date: startDate || null,
      end_date: endDate || null,
      status,
      notes: notes.trim() || null,
    };
    try {
      if (member) {
        await updateMember({
          brigadeId,
          memberId: member.id,
          body,
        }).unwrap();
        onSaved('Integrante de brigada actualizado.');
      } else {
        await createMember({ brigadeId, body }).unwrap();
        onSaved('Integrante agregado a la brigada.');
      }
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el integrante.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title={member ? 'Editar integrante' : 'Agregar integrante a la brigada'}
      eyebrow="SST · Conformación jerárquica"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Colaborador</span>
            <select
              className="input"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name} {employee.last_name ?? ''} ·{' '}
                  {employee.document_number}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Rol jerárquico</span>
            <select
              className="input"
              value={role}
              onChange={(event) =>
                setRole(event.target.value as EmergencyMemberRole)
              }
            >
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nivel jerárquico</span>
            <input
              className="input"
              type="number"
              min={1}
              max={20}
              value={hierarchy}
              onChange={(event) => setHierarchy(Number(event.target.value))}
            />
            <span className="field-hint">
              1 es el nivel más alto dentro de la brigada.
            </span>
          </label>
          <label className="field">
            <span>Fecha de ingreso</span>
            <input
              className="input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de retiro</span>
            <input
              className="input"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as 'active' | 'inactive')
              }
            >
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span>Notas</span>
          <textarea
            className="input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
          />
        </label>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={creating || updating}
          >
            {creating || updating ? 'Guardando…' : 'Guardar integrante'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
