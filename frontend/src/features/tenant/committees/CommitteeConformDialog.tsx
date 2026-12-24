import { useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useConformCommitteeMutation,
  useGetEmployeesQuery,
  type Committee,
} from '../../api/tenantApi';

interface ResultEntry {
  candidate_id: string;
  employee_id: string;
  employee_name: string;
  votes: number;
}

interface CommitteeConformDialogProps {
  open: boolean;
  committee: Committee;
  onClose: () => void;
  onSaved: () => void;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function CommitteeConformDialog({
  open,
  committee,
  onClose,
  onSaved,
}: CommitteeConformDialogProps) {
  const results = committee.election?.results as
    | { principals?: ResultEntry[]; alternates?: ResultEntry[] }
    | null
    | undefined;
  const workerPrincipals = results?.principals ?? [];
  const workerAlternates = results?.alternates ?? [];

  const [employerPrincipals, setEmployerPrincipals] = useState<string[]>(
    Array.from({ length: committee.principals_per_party }, () => ''),
  );
  const [employerAlternates, setEmployerAlternates] = useState<string[]>(
    Array.from({ length: committee.alternates_per_party }, () => ''),
  );
  const [presidentId, setPresidentId] = useState('');
  const [secretaryId, setSecretaryId] = useState('');
  const [actDate, setActDate] = useState(TODAY_ISO);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: employeesData } = useGetEmployeesQuery();
  const [conform, { isLoading: saving }] = useConformCommitteeMutation();

  const candidateEmployeeIds = useMemo(
    () => new Set(committee.candidates.map((candidate) => candidate.employee_id)),
    [committee.candidates],
  );
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      !candidateEmployeeIds.has(employee.id) &&
      !['terminated', 'inactive'].includes(employee.employment_status),
  );
  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));

  const employerOptions = [
    ...employerPrincipals.map((id) => {
      const employee = employeeById.get(id);
      return employee
        ? {
            employee_id: id,
            employee_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
            seat: 'principal' as const,
          }
        : null;
    }),
    ...employerAlternates.map((id) => {
      const employee = employeeById.get(id);
      return employee
        ? {
            employee_id: id,
            employee_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
            seat: 'alternate' as const,
          }
        : null;
    }),
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  const allMemberOptions = Array.from(
    new Map(
      [
        ...workerPrincipals.map((item) => ({
          employee_id: item.employee_id,
          employee_name: item.employee_name,
          party: 'worker' as const,
        })),
        ...workerAlternates.map((item) => ({
          employee_id: item.employee_id,
          employee_name: item.employee_name,
          party: 'worker' as const,
        })),
        ...employerOptions.map((item) => ({
          employee_id: item.employee_id,
          employee_name: item.employee_name,
          party: 'employer' as const,
        })),
      ].map((member) => [member.employee_id, member]),
    ).values(),
  );
  const presidentOptions =
    committee.type === 'copasst'
      ? allMemberOptions.filter((item) => item.party === 'employer')
      : allMemberOptions;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const employerMembers = [
      ...employerPrincipals.map((employee_id) => ({
        employee_id,
        seat: 'principal' as const,
      })),
      ...employerAlternates.map((employee_id) => ({
        employee_id,
        seat: 'alternate' as const,
      })),
    ];
    if (employerMembers.some((member) => !member.employee_id)) {
      setError('Completa todos los representantes del empleador.');
      return;
    }
    if (!presidentId || !secretaryId) {
      setError('Selecciona el presidente y el secretario.');
      return;
    }
    if (presidentId === secretaryId) {
      setError('El presidente y el secretario deben ser personas diferentes.');
      return;
    }

    try {
      await conform({
        id: committee.id,
        body: {
          employer_members: employerMembers,
          president_employee_id: presidentId,
          secretary_employee_id: secretaryId,
          act_date: actDate,
          notes: notes.trim() || null,
        },
      }).unwrap();
      onSaved();
      onClose();
    } catch (err) {
      setError(queryErrorMessage(err));
    }
  }

  function updateEmployer(
    seat: 'principal' | 'alternate',
    index: number,
    value: string,
  ) {
    if (seat === 'principal') {
      setEmployerPrincipals((current) =>
        current.map((item, position) => (position === index ? value : item)),
      );
    } else {
      setEmployerAlternates((current) =>
        current.map((item, position) => (position === index ? value : item)),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Conformar comité y generar acta"
      eyebrow={committee.short_label}
      onClose={onClose}
      wide
    >
      <form className="committee-form" onSubmit={handleSubmit}>
        <Alert tone="info" title="Resultado de la votación">
          {workerPrincipals.length > 0 ? (
            <ul className="committee-result-list">
              {workerPrincipals.map((item) => (
                <li key={item.candidate_id}>
                  Principal: <strong>{item.employee_name}</strong> · {item.votes}{' '}
                  voto(s)
                </li>
              ))}
              {workerAlternates.map((item) => (
                <li key={item.candidate_id}>
                  Suplente: <strong>{item.employee_name}</strong> · {item.votes}{' '}
                  voto(s)
                </li>
              ))}
            </ul>
          ) : (
            'Aún no hay resultados de votación.'
          )}
        </Alert>

        <div className="committee-form-section">
          <h3>Representantes del empleador</h3>
          <p className="committee-help">
            El empleador designa directamente a sus representantes. Deben ser
            personas distintas a los representantes de los trabajadores.
          </p>
          <div className="committee-form-grid">
            {employerPrincipals.map((value, index) => (
              <label className="field" key={`principal-${index}`}>
                <span>Principal {index + 1} *</span>
                <select
                  className="input"
                  value={value}
                  onChange={(event) =>
                    updateEmployer('principal', index, event.target.value)
                  }
                  required
                >
                  <option value="">Selecciona</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name ?? ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {employerAlternates.map((value, index) => (
              <label className="field" key={`alternate-${index}`}>
                <span>Suplente {index + 1}</span>
                <select
                  className="input"
                  value={value}
                  onChange={(event) =>
                    updateEmployer('alternate', index, event.target.value)
                  }
                  required={committee.alternates_per_party > 0}
                >
                  <option value="">Selecciona</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name ?? ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        <div className="committee-form-section">
          <h3>Presidente y secretario</h3>
          <div className="committee-form-grid">
            <label className="field">
              <span>Presidente *</span>
              <select
                className="input"
                value={presidentId}
                onChange={(event) => setPresidentId(event.target.value)}
                required
              >
                <option value="">Selecciona</option>
                {presidentOptions.map((member) => (
                  <option key={member.employee_id} value={member.employee_id}>
                    {member.employee_name}
                  </option>
                ))}
              </select>
              {committee.type === 'copasst' && (
                <small className="committee-help">
                  En el COPASST el presidente debe ser un representante del
                  empleador.
                </small>
              )}
            </label>
            <label className="field">
              <span>Secretario *</span>
              <select
                className="input"
                value={secretaryId}
                onChange={(event) => setSecretaryId(event.target.value)}
                required
              >
                <option value="">Selecciona</option>
                {allMemberOptions.map((member) => (
                  <option key={member.employee_id} value={member.employee_id}>
                    {member.employee_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Fecha del acta</span>
              <input
                className="input"
                type="date"
                value={actDate}
                onChange={(event) => setActDate(event.target.value)}
                required
              />
            </label>
          </div>
        </div>

        <label className="field">
          <span>Observaciones del acta</span>
          <textarea
            className="input"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ejemplo: elección realizada en asamblea general, escrutinio público, empates resueltos por orden de postulación."
            maxLength={4000}
          />
        </label>

        <Alert tone="warning">
          Al confirmar se generará el acta de conformación con los integrantes,
          los votos y las firmas. Después podrás cargar el PDF firmado.
        </Alert>

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={saving}
          >
            {saving ? 'Conformando…' : 'Conformar y generar acta'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
