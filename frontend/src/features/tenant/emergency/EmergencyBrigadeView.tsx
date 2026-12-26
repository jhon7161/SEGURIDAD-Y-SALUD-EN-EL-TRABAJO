import { FullScreenView } from '../../../components/FullScreenView';
import { OpenFileButton } from '../OpenFileButton';
import type {
  EmergencyBrigade,
  EmergencyBrigadeStatus,
  EmergencyBrigadeType,
  EmergencyEvidence,
  EmergencyEvidenceType,
  EmergencyMember,
  EmergencyMemberRole,
} from '../../api/tenantApi';

const BRIGADE_TYPE_LABELS: Record<EmergencyBrigadeType, string> = {
  evacuacion: 'Evacuación',
  primeros_auxilios: 'Primeros auxilios',
  contra_incendios: 'Contra incendios',
  comunicaciones: 'Comunicaciones',
  rescate: 'Rescate',
  mixta: 'Mixta',
  otra: 'Otra',
};

const BRIGADE_STATUS_LABELS: Record<EmergencyBrigadeStatus, string> = {
  draft: 'Borrador',
  active: 'Activa',
  inactive: 'Inactiva',
};

const MEMBER_ROLE_LABELS: Record<EmergencyMemberRole, string> = {
  jefe_brigada: 'Jefe de brigada',
  subjefe: 'Subjefe',
  coordinador: 'Coordinador',
  brigadista: 'Brigadista',
  suplente: 'Suplente',
};

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value.length > 10 ? value : `${value}T00:00:00`));
}

function statusBadge(status: EmergencyBrigadeStatus) {
  if (status === 'active') return 'badge badge--self-compliant';
  if (status === 'draft') return 'badge badge--self-partial';
  return 'badge badge--self-non-compliant';
}

interface EmergencyBrigadeViewProps {
  open: boolean;
  brigade: EmergencyBrigade | null;
  members: EmergencyMember[];
  evidence: EmergencyEvidence[];
  canManage: boolean;
  onClose: () => void;
  onEditBrigade: (brigade: EmergencyBrigade) => void;
  onAddMember: (brigadeId: string) => void;
  onEditMember: (brigadeId: string, member: EmergencyMember) => void;
  onDeleteMember: (member: EmergencyMember) => void;
  onAddEvidence: (
    targetType: 'brigade' | 'member',
    targetId: string,
    evidenceType: EmergencyEvidenceType,
    defaultTitle: string,
    subtitle?: string,
  ) => void;
  onDeleteEvidence: (id: string) => void;
  onError: (message: string) => void;
}

export function EmergencyBrigadeView({
  open,
  brigade,
  members,
  evidence,
  canManage,
  onClose,
  onEditBrigade,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onAddEvidence,
  onDeleteEvidence,
  onError,
}: EmergencyBrigadeViewProps) {
  if (!brigade) return null;

  const brigadeMembers = members
    .filter((member) => member.brigade_id === brigade.id)
    .sort((a, b) => a.hierarchy_level - b.hierarchy_level);
  const acts = evidence.filter(
    (item) =>
      item.brigade_id === brigade.id && item.evidence_type === 'brigade_act',
  );

  return (
    <FullScreenView
      open={open}
      title={brigade.name}
      eyebrow="SST · Emergencias · Brigada"
      wide
      onClose={onClose}
    >
      <div className="emergency-brigade-view">
        <div className="emergency-brigade-view__summary">
          <div className="emergency-brigade-view__top">
            <div className="emergency-brigade-view__badges">
              <span className="module-chip">
                {BRIGADE_TYPE_LABELS[brigade.brigade_type] ??
                  brigade.brigade_type}
              </span>
              <span className={statusBadge(brigade.status)}>
                {BRIGADE_STATUS_LABELS[brigade.status] ?? brigade.status}
              </span>
            </div>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onClose}
            >
              Cerrar brigada
            </button>
          </div>

          <p className="emergency-brigade-view__meta">
            {brigade.site_name}
            {brigade.plan_title
              ? ` · ${brigade.plan_title}`
              : ' · Sin plan asociado'}
            {` · ${brigadeMembers.length} integrante${
              brigadeMembers.length === 1 ? '' : 's'
            }`}
            {brigade.formed_at
              ? ` · Conformada el ${formatDate(brigade.formed_at)}`
              : ''}
          </p>

          {brigade.notes && (
            <p className="table-secondary">{brigade.notes}</p>
          )}

          {(canManage || acts.length > 0) && (
            <div className="emergency-brigade-view__actions">
              {canManage && (
                <>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => onEditBrigade(brigade)}
                  >
                    Editar brigada
                  </button>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => onAddMember(brigade.id)}
                  >
                    Agregar integrante
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() =>
                      onAddEvidence(
                        'brigade',
                        brigade.id,
                        'brigade_act',
                        `Acta de conformación · ${brigade.name}`,
                        brigade.site_name,
                      )
                    }
                  >
                    Acta de conformación
                  </button>
                </>
              )}
              {acts.length > 0 && (
                <div className="emergency-brigade-view__acts">
                  {acts.map((file) => (
                    <div key={file.id} className="row-actions">
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={file.file_path}
                        label={`Acta: ${file.file_name}`}
                        onError={onError}
                      />
                      {canManage && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => onDeleteEvidence(file.id)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="form-section emergency-brigade-view__members">
          <div className="form-section-heading">
            <h3>Conformación jerárquica</h3>
            <p>
              Jefe, subjefe, coordinadores y brigadistas. Cada integrante puede
              tener varios certificados de cursos.
            </p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nivel</th>
                  <th>Integrante</th>
                  <th>Rol</th>
                  <th>Certificados</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {brigadeMembers.map((member) => {
                  const certificates = evidence.filter(
                    (item) =>
                      item.member_id === member.id &&
                      item.evidence_type === 'course_certificate',
                  );
                  return (
                    <tr key={member.id}>
                      <td>{member.hierarchy_level}</td>
                      <td>
                        <div className="table-primary">
                          {member.employee_name}
                        </div>
                        <div className="table-secondary">
                          {member.document_type} {member.document_number}
                          {member.area_name ? ` · ${member.area_name}` : ''}
                        </div>
                      </td>
                      <td>
                        {MEMBER_ROLE_LABELS[member.role] ?? member.role}
                        {member.status === 'inactive' ? ' · Inactivo' : ''}
                      </td>
                      <td>
                        <div>
                          {member.certificate_count} certificado(s)
                          {member.next_certificate_expiry
                            ? ` · próximo vence ${formatDate(
                                member.next_certificate_expiry,
                              )}`
                            : ''}
                        </div>
                        {certificates.map((file) => (
                          <div key={file.id} className="row-actions">
                            <OpenFileButton
                              bucket="sst-evidence"
                              path={file.file_path}
                              label={file.title}
                              onError={onError}
                            />
                            {canManage && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => onDeleteEvidence(file.id)}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </td>
                      {canManage && (
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() =>
                                onAddEvidence(
                                  'member',
                                  member.id,
                                  'course_certificate',
                                  `Certificado · ${member.employee_name}`,
                                  `${member.brigade_name} · ${
                                    MEMBER_ROLE_LABELS[member.role] ??
                                    member.role
                                  }`,
                                )
                              }
                            >
                              Certificado
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() =>
                                onEditMember(brigade.id, member)
                              }
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => onDeleteMember(member)}
                            >
                              Retirar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {brigadeMembers.length === 0 && (
                  <tr>
                    <td
                      colSpan={canManage ? 5 : 4}
                      className="table-empty"
                    >
                      <div className="table-empty__content">
                        <span>
                          Sin integrantes. Agrega la conformación jerárquica.
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            className="button button--primary button--small"
                            onClick={() => onAddMember(brigade.id)}
                          >
                            Agregar primer integrante
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </FullScreenView>
  );
}
