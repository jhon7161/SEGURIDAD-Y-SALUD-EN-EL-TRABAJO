import type { CommitteeCandidate } from '../../api/tenantApi';

const CANDIDATE_STATUS_LABELS: Record<string, string> = {
  nominated: 'Postulado',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  withdrawn: 'Retirado',
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface CommitteeCandidateCardProps {
  candidate: CommitteeCandidate;
  canManage: boolean;
  showVotes?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
}

export function CommitteeCandidateCard({
  candidate,
  canManage,
  showVotes = false,
  selected = false,
  onSelect,
  onApprove,
  onReject,
}: CommitteeCandidateCardProps) {
  return (
    <article
      className={`committee-card${selected ? ' committee-card--selected' : ''}`}
    >
      <div className="committee-photo">
        {candidate.photo_url ? (
          <img
            src={candidate.photo_url}
            alt={`Foto de ${candidate.employee_name}`}
          />
        ) : (
          <span aria-hidden="true">{initials(candidate.employee_name)}</span>
        )}
      </div>
      <div className="committee-card-body">
        <div className="committee-card-head">
          <div>
            <strong>{candidate.employee_name}</strong>
            <span>
              {candidate.position_name ?? 'Colaborador'}
              {candidate.area_name ? ` · ${candidate.area_name}` : ''}
            </span>
          </div>
          <span className={`badge badge--committee-${candidate.status}`}>
            {CANDIDATE_STATUS_LABELS[candidate.status] ?? candidate.status}
          </span>
        </div>

        {candidate.bio && <p className="committee-card-bio">{candidate.bio}</p>}
        {candidate.motivation && (
          <blockquote className="committee-card-quote">
            “{candidate.motivation}”
          </blockquote>
        )}

        <div className="committee-card-foot">
          {showVotes && (
            <span className="committee-votes">
              {candidate.votes_count} voto
              {candidate.votes_count === 1 ? '' : 's'}
            </span>
          )}
          <div className="committee-card-actions">
            {canManage && candidate.status === 'nominated' && (
              <>
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={onApprove}
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={onReject}
                >
                  Rechazar
                </button>
              </>
            )}
            {onSelect && candidate.status === 'approved' && (
              <button
                type="button"
                className={`button button--small ${
                  selected ? 'button--primary' : 'button--ghost'
                }`}
                onClick={onSelect}
              >
                {selected ? 'Seleccionado' : 'Seleccionar'}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
