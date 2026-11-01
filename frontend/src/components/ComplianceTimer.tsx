import type { ComplianceItem } from '../features/api/tenantApi';

interface ComplianceTimerProps {
  item: ComplianceItem;
  canManage?: boolean;
  canUpload?: boolean;
  readOnlyReason?: string;
  onUnlock?: (item: ComplianceItem) => void;
  onUpload?: (item: ComplianceItem) => void;
}

const STATUS_LABEL: Record<string, string> = {
  valid: 'Vigente',
  expiring: 'Por vencer',
  grace: 'En gracia',
  blocked: 'Bloqueado',
  waived: 'Exonerado',
};

const STATUS_CLASS: Record<string, string> = {
  valid: 'compliance--valid',
  expiring: 'compliance--expiring',
  grace: 'compliance--grace',
  blocked: 'compliance--blocked',
  waived: 'compliance--waived',
};

function barPercent(item: ComplianceItem): number {
  if (item.expires_at === null) return 100;
  if (item.status === 'blocked') return 0;
  if (item.days_remaining === null) return 100;
  if (item.days_remaining >= 30) return 100;
  if (item.days_remaining >= 0) return Math.round((item.days_remaining / 30) * 60);
  const grace = item.grace_ends_at
    ? Math.max(
        0,
        Math.round(
          ((new Date(item.grace_ends_at).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24 * 30)) *
            40,
        ),
      )
    : 0;
  return Math.min(40, grace + 0);
}

export function ComplianceTimer({
  item,
  canManage,
  canUpload,
  readOnlyReason,
  onUnlock,
  onUpload,
}: ComplianceTimerProps) {
  const status = item.status;
  const days = item.days_remaining;
  const percent = barPercent(item);

  return (
    <article className={`compliance-card ${STATUS_CLASS[status] ?? ''}`}>
      <div className="compliance-head">
        <div>
          <span className="compliance-type">
            {item.responsible_area.toUpperCase()} · {item.document_type}
          </span>
          <h3>{item.title}</h3>
          <p className="compliance-employee">{item.employee_name}</p>
        </div>
        <span className={`badge ${STATUS_CLASS[status] ?? ''}`}>
          {STATUS_LABEL[status] ?? status}
        </span>
      </div>

      <div className="compliance-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(4, percent)}%` }} />
      </div>

      <div className="compliance-meta">
        <span>
          {item.expires_at
            ? `Vence: ${item.expires_at}`
            : 'Sin vencimiento'}
        </span>
        {days !== null && (
          <strong>
            {days >= 0
              ? `${days} día${days === 1 ? '' : 's'} restantes`
              : `${Math.abs(days)} día${Math.abs(days) === 1 ? '' : 's'} vencido`}
          </strong>
        )}
        {item.grace_ends_at && status !== 'valid' && (
          <span>Gracia hasta: {item.grace_ends_at}</span>
        )}
        {item.unlock_count > 0 && (
          <span>Desbloqueos: {item.unlock_count}</span>
        )}
      </div>

      <div className="compliance-actions">
        {item.file_path && (
          <span className="table-secondary">Documento cargado</span>
        )}
        {readOnlyReason && (
          <span className="table-secondary">{readOnlyReason}</span>
        )}
        {canUpload && onUpload && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => onUpload(item)}
          >
            Subir documento
          </button>
        )}
        {canManage && status === 'blocked' && onUnlock && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => onUnlock(item)}
          >
            Desbloquear y reiniciar
          </button>
        )}
      </div>
    </article>
  );
}
