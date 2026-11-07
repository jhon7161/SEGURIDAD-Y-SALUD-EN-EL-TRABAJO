import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Alert } from '../../../../components/Alert';
import {
  useGetCommitteesQuery,
  type Committee,
  type CommitteeType,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import type { StandardComponentProps } from '../standardComponentTypes';
import type { StandardMatrixTemplate } from '../standardMatrixTemplates';

interface StandardCommitteeRecordProps extends StandardComponentProps {
  committeeType: CommitteeType;
  template: StandardMatrixTemplate;
}

function roleLabel(member: {
  role: string;
  seat: string;
  party: string;
}): string {
  if (member.role === 'president') return 'Presidente';
  if (member.role === 'secretary') return 'Secretario';
  const seat = member.seat === 'alternate' ? 'Suplente' : 'Principal';
  return `${member.party === 'employer' ? 'Empleador' : 'Trabajadores'} · ${seat}`;
}

function CommitteeSummary({ committee }: { committee: Committee }) {
  const employer = committee.members.filter(
    (member) => member.party === 'employer',
  );
  const workers = committee.members.filter(
    (member) => member.party === 'worker',
  );
  return (
    <div className="committee-standard-summary">
      <div className="committee-standard-summary__head">
        <div>
          <span className="stat-label">Comité vigente</span>
          <strong>{committee.type_label}</strong>
          <span className="table-secondary">
            {committee.period_start} — {committee.period_end} ·{' '}
            {committee.status}
          </span>
        </div>
        <Link to="/app/comites" className="button button--ghost button--small">
          Abrir comités y elecciones
        </Link>
      </div>
      <div className="committee-standard-summary__parties">
        <section>
          <h4>Representantes del empleador</h4>
          {employer.length === 0 && (
            <p className="table-secondary">Sin integrantes registrados.</p>
          )}
          <ul>
            {employer.map((member) => (
              <li key={member.id}>
                <strong>{member.employee_name}</strong>
                <span>
                  {roleLabel(member)} · {member.position_name ?? 'Sin cargo'}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h4>Representantes de los trabajadores</h4>
          {workers.length === 0 && (
            <p className="table-secondary">Sin integrantes registrados.</p>
          )}
          <ul>
            {workers.map((member) => (
              <li key={member.id}>
                <strong>{member.employee_name}</strong>
                <span>
                  {roleLabel(member)} · {member.position_name ?? 'Sin cargo'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {committee.acts.length > 0 && (
        <div className="committee-standard-summary__acts">
          <span className="stat-label">Actas de conformación o escrutinio</span>
          <div>
            {committee.acts.map((act) =>
              act.file_url ? (
                <a
                  key={act.id}
                  href={act.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="button button--ghost button--small"
                >
                  {act.act_number} · PDF
                </a>
              ) : (
                <span key={act.id} className="badge">
                  {act.act_number}
                </span>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function StandardCommitteeRecord({
  workspace,
  canManage,
  onChanged,
  committeeType,
  template,
}: StandardCommitteeRecordProps) {
  const { data, isLoading, isError } = useGetCommitteesQuery({
    year: workspace.year,
  });
  const committee = data?.items.find((item) => item.type === committeeType);

  let headerContent: ReactNode = null;
  if (isLoading) {
    headerContent = (
      <p className="table-secondary">Cargando integrantes del comité…</p>
    );
  } else if (isError) {
    headerContent = (
      <Alert tone="error">
        No se pudieron cargar los integrantes del comité. Revisa el módulo de
        comités.
      </Alert>
    );
  } else if (!committee) {
    headerContent = (
      <Alert tone="info">
        Aún no hay un comité conformado para este año.{' '}
        <Link to="/app/comites">Crea o conforma el comité</Link> y sus
        integrantes aparecerán aquí automáticamente.
      </Alert>
    );
  } else {
    headerContent = <CommitteeSummary committee={committee} />;
  }

  return (
    <StandardMatrixRecord
      workspace={workspace}
      canManage={canManage}
      onChanged={onChanged}
      template={template}
      headerContent={headerContent}
    />
  );
}
