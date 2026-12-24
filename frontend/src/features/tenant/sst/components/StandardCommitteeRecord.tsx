import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Alert } from '../../../../components/Alert';
import {
  useGetCommitteesQuery,
  type Committee,
  type CommitteeType,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { CommitteeProcessPanel } from '../../committees/CommitteeProcessPanel';
import { CommitteeActivitiesPanel } from '../../committees/CommitteeActivitiesPanel';
import {
  committeeMemberOrigin,
  committeeStatusLabel,
  formatCommitteeDateRange,
} from '../../committees/committeeProcess';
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

function partyLabel(party: string): string {
  return party === 'employer' ? 'Empleador' : 'Trabajadores';
}

function roleShortLabel(member: {
  role: string;
}): string {
  if (member.role === 'president') return 'Presidente';
  if (member.role === 'secretary') return 'Secretario';
  return 'Integrante';
}

function CommitteeSummary({
  committee,
  year,
}: {
  committee: Committee;
  year: number;
}) {
  const members = [...committee.members].sort((a, b) => {
    if (a.party !== b.party) return a.party === 'employer' ? -1 : 1;
    if (a.seat !== b.seat) return a.seat === 'principal' ? -1 : 1;
    const roleOrder: Record<string, number> = {
      president: 0,
      secretary: 1,
      member: 2,
    };
    return (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2);
  });
  return (
    <div className="committee-standard-summary">
      <div className="committee-standard-summary__head">
        <div>
          <span className="stat-label">Comité vigente</span>
          <strong>{committee.type_label}</strong>
          <span className="table-secondary">
            {formatCommitteeDateRange(committee.period_start, committee.period_end)} ·{' '}
            {committeeStatusLabel(committee.status)}
          </span>
        </div>
        <div className="row-actions">
          <Link to={`/app/comites?year=${year}&vista=conformacion`} className="button button--ghost button--small" title="Gestionar conformación, elecciones y actualizaciones del comité">
            Gestionar comité
          </Link>
        </div>
      </div>
      <div className="table-wrap committee-standard-summary__table">
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Parte</th>
              <th>Integrante</th>
              <th>Documento</th>
              <th>Cargo</th>
              <th>Rol</th>
              <th>Tipo</th>
              <th>Origen</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  Sin integrantes registrados.
                </td>
              </tr>
            )}
            {members.map((member) => (
              <tr key={member.id}>
                <td>
                  <span
                    className={`badge ${
                      member.party === 'employer'
                        ? 'badge--sst'
                        : 'badge--self-compliant'
                    }`}
                  >
                    {partyLabel(member.party)}
                  </span>
                </td>
                <td>
                  <div className="table-primary">{member.employee_name}</div>
                </td>
                <td>{member.document_number || '—'}</td>
                <td>{member.position_name ?? 'Sin cargo'}</td>
                <td>{roleShortLabel(member)}</td>
                <td>
                  <span
                    className={`badge ${
                      member.seat === 'alternate'
                        ? 'badge--self-partial'
                        : 'badge--none'
                    }`}
                  >
                    {member.seat === 'alternate' ? 'Suplente' : 'Principal'}
                  </span>
                </td>
                <td className="table-secondary">
                  {committeeMemberOrigin(committee, member)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function printCommitteeAct(committee: Committee, row: SstMatrixRow) {
  const cells = row.cells;
  const actNumber = String(cells.act_number ?? 'Acta de reunión');
  const actDate = String(cells.meeting_date ?? '');
  const topics = String(cells.topics ?? '');
  const attendees = String(cells.attendees ?? '');
  const training = String(cells.training ?? '');
  const commitments = String(cells.commitments ?? '');
  const members = committee.members
    .map(
      (member) =>
        `<li>${escapeHtml(member.employee_name)} · ${escapeHtml(
          roleLabel(member),
        )} · ${escapeHtml(member.position_name ?? 'Sin cargo')}</li>`,
    )
    .join('');
  const popup = window.open('', '_blank', 'width=920,height=760');
  if (!popup) return;
  popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>${escapeHtml(actNumber)}</title>
<style>
body{font-family:Arial,Helvetica,sans-serif;padding:38px;line-height:1.55;color:#111}
h1{font-size:19px;margin:0 0 4px}
h2{font-size:15px;margin:18px 0 6px}
.meta{color:#444;font-size:13px;margin-bottom:18px}
ul{margin:0;padding-left:20px;font-size:13px}
pre{white-space:pre-wrap;font-family:inherit;font-size:13px;margin:0}
.section{border-top:1px solid #ccc;margin-top:14px;padding-top:10px}
</style></head><body>
<h1>${escapeHtml(committee.type_label)}</h1>
<div class="meta">${escapeHtml(actNumber)} · ${escapeHtml(actDate)}</div>
<h2>Integrantes</h2>
<ul>${members}</ul>
<div class="section"><h2>Temas tratados</h2><pre>${escapeHtml(topics)}</pre></div>
<div class="section"><h2>Participantes</h2><pre>${escapeHtml(attendees)}</pre></div>
<div class="section"><h2>Capacitación</h2><pre>${escapeHtml(training)}</pre></div>
<div class="section"><h2>Compromisos</h2><pre>${escapeHtml(commitments)}</pre></div>
</body></html>`);
  popup.document.close();
  popup.focus();
  popup.print();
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
      <CommitteeProcessPanel
        committee={null}
        type={committeeType}
        year={workspace.year}
        seats={data?.seats[committeeType] ?? null}
      />
    );
  } else {
    const showOperations =
      committeeType === 'convivencia' &&
      (committee.status === 'conformed' ||
        committee.meetings.length > 0 ||
        committee.trainings.length > 0 ||
        committee.inspections.length > 0);
    headerContent = (
      <>
        <CommitteeSummary committee={committee} year={workspace.year} />
        {showOperations && (
          <CommitteeActivitiesPanel
            committee={committee}
            canManage={canManage && workspace.can_edit}
            title="Capacitación, funcionamiento y evaluación del Comité de Convivencia Laboral"
          />
        )}
        <CommitteeProcessPanel
          committee={committee}
          type={committeeType}
          year={workspace.year}
          seats={data?.seats[committeeType] ?? null}
          showManageLink={false}
        />
      </>
    );
  }

  return (
    <StandardMatrixRecord
      workspace={workspace}
      canManage={canManage}
      onChanged={onChanged}
      template={template}
      headerContent={headerContent}
      renderRowActions={
        committee
          ? (row) => (
              <button
                type="button"
                className="flex-matrix__icon flex-matrix__icon--text"
                title="Imprimir acta"
                aria-label={`Imprimir acta ${
                  String(row.cells.act_number ?? '')
                }`}
                onClick={() => printCommitteeAct(committee, row)}
              >
                PDF
              </button>
            )
          : undefined
      }
    />
  );
}
