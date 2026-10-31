import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useDeleteEmergencyEvidenceMutation,
  useDeleteEmergencyMemberMutation,
  useGetEmergencyOverviewQuery,
  useGetEmployeesQuery,
  useGetTenantSitesQuery,
  type EmergencyBrigade,
  type EmergencyBrigadeType,
  type EmergencyDrill,
  type EmergencyDrillStatus,
  type EmergencyDrillType,
  type EmergencyEvidenceType,
  type EmergencyMember,
  type EmergencyMemberRole,
  type EmergencyPlan,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { EmergencyBrigadeDialog } from './EmergencyBrigadeDialog';
import { EmergencyDrillDialog } from './EmergencyDrillDialog';
import { EmergencyEvidenceDialog } from './EmergencyEvidenceDialog';
import { EmergencyMemberDialog } from './EmergencyMemberDialog';
import { EmergencyPlanDialog } from './EmergencyPlanDialog';

const PLAN_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  approved: 'Aprobado',
  active: 'Vigente',
  archived: 'Archivado',
};

const BRIGADE_TYPE_LABELS: Record<EmergencyBrigadeType, string> = {
  evacuacion: 'Evacuación',
  primeros_auxilios: 'Primeros auxilios',
  contra_incendios: 'Contra incendios',
  comunicaciones: 'Comunicaciones',
  rescate: 'Rescate',
  mixta: 'Mixta',
  otra: 'Otra',
};

const MEMBER_ROLE_LABELS: Record<EmergencyMemberRole, string> = {
  jefe_brigada: 'Jefe de brigada',
  subjefe: 'Subjefe',
  coordinador: 'Coordinador',
  brigadista: 'Brigadista',
  suplente: 'Suplente',
};

const DRILL_TYPE_LABELS: Record<EmergencyDrillType, string> = {
  simulacro: 'Simulacro',
  emergencia_real: 'Emergencia real',
};

const DRILL_STATUS_LABELS: Record<EmergencyDrillStatus, string> = {
  planned: 'Programado',
  executed: 'Ejecutado',
  cancelled: 'Cancelado',
};

const EVIDENCE_TYPE_LABELS: Record<EmergencyEvidenceType, string> = {
  plan_document: 'Documento del plan',
  brigade_act: 'Acta de conformación',
  course_certificate: 'Certificado de curso',
  drill_evidence: 'Evidencia de simulacro',
  real_emergency_evidence: 'Evidencia de emergencia real',
  other: 'Otra evidencia',
};

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value.length > 10 ? value : `${value}T00:00:00`));
}

function statusBadge(status: string) {
  if (status === 'active' || status === 'approved' || status === 'executed') {
    return 'badge badge--self-compliant';
  }
  if (status === 'draft' || status === 'planned') {
    return 'badge badge--self-partial';
  }
  if (status === 'cancelled' || status === 'inactive' || status === 'archived') {
    return 'badge badge--self-non-compliant';
  }
  return 'badge badge--self-na';
}

interface EvidenceDialogState {
  open: boolean;
  targetType: 'plan' | 'brigade' | 'member' | 'drill';
  targetId: string;
  evidenceType: EmergencyEvidenceType;
  defaultTitle: string;
  subtitle?: string;
}

const EMPTY_EVIDENCE: EvidenceDialogState = {
  open: false,
  targetType: 'plan',
  targetId: '',
  evidenceType: 'other',
  defaultTitle: '',
};

export function TenantEmergencyPage() {
  const [siteFilter, setSiteFilter] = useState('');
  const { data, isError } = useGetEmergencyOverviewQuery(
    siteFilter ? { site_id: siteFilter } : undefined,
  );
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const [deleteMember] = useDeleteEmergencyMemberMutation();
  const [deleteEvidence] = useDeleteEmergencyEvidenceMutation();

  const [planDialog, setPlanDialog] = useState<{
    open: boolean;
    plan: EmergencyPlan | null;
  }>({ open: false, plan: null });
  const [brigadeDialog, setBrigadeDialog] = useState<{
    open: boolean;
    brigade: EmergencyBrigade | null;
  }>({ open: false, brigade: null });
  const [memberDialog, setMemberDialog] = useState<{
    open: boolean;
    brigadeId: string;
    member: EmergencyMember | null;
  }>({ open: false, brigadeId: '', member: null });
  const [drillDialog, setDrillDialog] = useState<{
    open: boolean;
    drill: EmergencyDrill | null;
  }>({ open: false, drill: null });
  const [evidenceDialog, setEvidenceDialog] =
    useState<EvidenceDialogState>(EMPTY_EVIDENCE);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const sites = sitesData?.items ?? [];
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );
  const plans = data?.plans ?? [];
  const brigades = data?.brigades ?? [];
  const members = data?.members ?? [];
  const drills = data?.drills ?? [];
  const evidence = data?.evidence ?? [];
  const summary = data?.summary;

  function evidenceFor(target: {
    planId?: string;
    brigadeId?: string;
    memberId?: string;
    drillId?: string;
    type?: EmergencyEvidenceType;
  }) {
    return evidence.filter((item) => {
      if (target.planId && item.plan_id !== target.planId) return false;
      if (target.brigadeId && item.brigade_id !== target.brigadeId) return false;
      if (target.memberId && item.member_id !== target.memberId) return false;
      if (target.drillId && item.drill_id !== target.drillId) return false;
      if (target.type && item.evidence_type !== target.type) return false;
      return true;
    });
  }

  async function handleDeleteMember(member: EmergencyMember) {
    if (
      !window.confirm(
        `¿Retirar a ${member.employee_name} de la brigada ${member.brigade_name}?`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteMember({
        brigadeId: member.brigade_id,
        memberId: member.id,
      }).unwrap();
      setSuccess('Integrante retirado de la brigada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo retirar el integrante.'));
    }
  }

  async function handleDeleteEvidence(id: string) {
    if (!window.confirm('¿Eliminar esta evidencia?')) return;
    setError(null);
    try {
      await deleteEvidence(id).unwrap();
      setSuccess('Evidencia eliminada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar la evidencia.'));
    }
  }

  function openEvidence(
    targetType: EvidenceDialogState['targetType'],
    targetId: string,
    evidenceType: EmergencyEvidenceType,
    defaultTitle: string,
    subtitle?: string,
  ) {
    setEvidenceDialog({
      open: true,
      targetType,
      targetId,
      evidenceType,
      defaultTitle,
      subtitle,
    });
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Emergencias</span>
          <h2>Plan de emergencias y brigadas</h2>
          <p>
            Planes por sede, conformación jerárquica de brigadas, certificados
            de cursos, actas de conformación y evidencias de simulacros o
            emergencias reales.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setBrigadeDialog({ open: true, brigade: null })}
          >
            Nueva brigada
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setDrillDialog({ open: true, drill: null })}
          >
            Registrar simulacro
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => setPlanDialog({ open: true, plan: null })}
          >
            Nuevo plan
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {success && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error">
            No se pudo cargar el plan de emergencias.
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Planes activos</span>
          <strong className="stat-value">{summary?.active_plans ?? 0}</strong>
          <span className="stat-hint">{summary?.plans ?? 0} planes registrados</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Brigadas activas</span>
          <strong className="stat-value">{summary?.active_brigades ?? 0}</strong>
          <span className="stat-hint">
            {summary?.active_members ?? 0} brigadistas activos
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Certificados</span>
          <strong className="stat-value">{summary?.certificates ?? 0}</strong>
          <span className="stat-hint">
            {summary?.expiring_certificates ?? 0} vencen en 30 días
          </span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Simulacros ejecutados</span>
          <strong className="stat-value">{summary?.executed_drills ?? 0}</strong>
          <span className="stat-hint">
            {summary?.planned_drills ?? 0} programados
          </span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Planes de emergencias</h3>
          <p>Documento, alcance, responsables y próxima revisión por sede.</p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Sede</th>
                <th>Vigencia</th>
                <th>Revisión</th>
                <th>Estado</th>
                <th>Evidencias</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => {
                const files = evidenceFor({
                  planId: plan.id,
                  type: 'plan_document',
                });
                return (
                  <tr key={plan.id}>
                    <td>
                      <div className="table-primary">{plan.title}</div>
                      <div className="table-secondary">Versión {plan.version}</div>
                    </td>
                    <td>{plan.site_name}</td>
                    <td>{formatDate(plan.effective_date)}</td>
                    <td>{formatDate(plan.review_date)}</td>
                    <td>
                      <span className={statusBadge(plan.status)}>
                        {PLAN_STATUS_LABELS[plan.status] ?? plan.status}
                      </span>
                    </td>
                    <td>
                      {files.map((file) => (
                        <div key={file.id} style={{ marginBottom: 4 }}>
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={file.file_path}
                            label={file.file_name}
                            onError={setError}
                          />
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => handleDeleteEvidence(file.id)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      {files.length === 0 && (
                        <span className="table-secondary">Sin documento</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => setPlanDialog({ open: true, plan })}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() =>
                            openEvidence(
                              'plan',
                              plan.id,
                              'plan_document',
                              `Documento · ${plan.title}`,
                              `${plan.site_name} · versión ${plan.version}`,
                            )
                          }
                        >
                          Subir documento
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {plans.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay planes de emergencias registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Brigadas y conformación jerárquica</h3>
          <p>
            Jefe, subjefe, coordinadores y brigadistas. Cada integrante puede
            tener varios certificados de cursos.
          </p>
        </div>
        <div className="content-grid">
          {brigades.map((brigade) => {
            const brigadeMembers = members
              .filter((member) => member.brigade_id === brigade.id)
              .sort((a, b) => a.hierarchy_level - b.hierarchy_level);
            const acts = evidenceFor({
              brigadeId: brigade.id,
              type: 'brigade_act',
            });
            return (
              <div className="form-section" key={brigade.id} style={{ margin: 0 }}>
                <div className="form-section-heading">
                  <div>
                    <span className="module-chip">
                      {BRIGADE_TYPE_LABELS[brigade.brigade_type]}
                    </span>
                    <h3>{brigade.name}</h3>
                    <p>
                      {brigade.site_name}
                      {brigade.plan_title ? ` · ${brigade.plan_title}` : ''} ·{' '}
                      {brigade.member_count} integrantes
                    </p>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        setBrigadeDialog({ open: true, brigade })
                      }
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        openEvidence(
                          'brigade',
                          brigade.id,
                          'brigade_act',
                          `Acta de conformación · ${brigade.name}`,
                          brigade.site_name,
                        )
                      }
                    >
                      Acta
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        setMemberDialog({
                          open: true,
                          brigadeId: brigade.id,
                          member: null,
                        })
                      }
                    >
                      Agregar integrante
                    </button>
                  </div>
                </div>
                <div className="row-actions" style={{ marginBottom: 8 }}>
                  <span className={statusBadge(brigade.status)}>
                    {brigade.status === 'active'
                      ? 'Activa'
                      : brigade.status === 'inactive'
                        ? 'Inactiva'
                        : 'Borrador'}
                  </span>
                  {brigade.formed_at && (
                    <span className="table-secondary">
                      Conformada el {formatDate(brigade.formed_at)}
                    </span>
                  )}
                </div>
                {acts.length > 0 && (
                  <div style={{ marginBottom: 8 }}>
                    {acts.map((file) => (
                      <div key={file.id} className="row-actions">
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={file.file_path}
                          label={`Acta: ${file.file_name}`}
                          onError={setError}
                        />
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => handleDeleteEvidence(file.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nivel</th>
                        <th>Integrante</th>
                        <th>Rol</th>
                        <th>Certificados</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {brigadeMembers.map((member) => {
                        const certificates = evidenceFor({
                          memberId: member.id,
                          type: 'course_certificate',
                        });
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
                            <td>{MEMBER_ROLE_LABELS[member.role] ?? member.role}</td>
                            <td>
                              <div>
                                {member.certificate_count} certificado(s)
                                {member.next_certificate_expiry
                                  ? ` · próximo vence ${formatDate(member.next_certificate_expiry)}`
                                  : ''}
                              </div>
                              {certificates.map((file) => (
                                <div key={file.id} className="row-actions">
                                  <OpenFileButton
                                    bucket="sst-evidence"
                                    path={file.file_path}
                                    label={file.title}
                                    onError={setError}
                                  />
                                  <button
                                    type="button"
                                    className="button button--ghost button--small"
                                    onClick={() => handleDeleteEvidence(file.id)}
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="button button--ghost button--small"
                                  onClick={() =>
                                    openEvidence(
                                      'member',
                                      member.id,
                                      'course_certificate',
                                      `Certificado · ${member.employee_name}`,
                                      `${member.brigade_name} · ${MEMBER_ROLE_LABELS[member.role]}`,
                                    )
                                  }
                                >
                                  Certificado
                                </button>
                                <button
                                  type="button"
                                  className="button button--ghost button--small"
                                  onClick={() =>
                                    setMemberDialog({
                                      open: true,
                                      brigadeId: brigade.id,
                                      member,
                                    })
                                  }
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="button button--ghost button--small"
                                  onClick={() => handleDeleteMember(member)}
                                >
                                  Retirar
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {brigadeMembers.length === 0 && (
                        <tr>
                          <td colSpan={5} className="table-empty">
                            Sin integrantes. Agrega la conformación jerárquica.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          {brigades.length === 0 && (
            <p className="table-secondary">
              No hay brigadas registradas. Crea la primera brigada.
            </p>
          )}
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Simulacros y emergencias reales</h3>
          <p>
            Programación, ejecución, participantes, hallazgos y evidencia
            fotográfica o documental.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Tipo</th>
                <th>Sede</th>
                <th>Fecha</th>
                <th>Participantes</th>
                <th>Estado</th>
                <th>Evidencia</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {drills.map((drill) => {
                const files = evidenceFor({ drillId: drill.id });
                return (
                  <tr key={drill.id}>
                    <td>
                      <div className="table-primary">{drill.title}</div>
                      {drill.brigade_name && (
                        <div className="table-secondary">
                          {drill.brigade_name}
                        </div>
                      )}
                    </td>
                    <td>{DRILL_TYPE_LABELS[drill.drill_type]}</td>
                    <td>{drill.site_name}</td>
                    <td>
                      {formatDate(drill.scheduled_date)}
                      {drill.executed_at && (
                        <div className="table-secondary">
                          Ejecutado {formatDate(drill.executed_at)}
                        </div>
                      )}
                    </td>
                    <td>{drill.participants_count ?? '—'}</td>
                    <td>
                      <span className={statusBadge(drill.status)}>
                        {DRILL_STATUS_LABELS[drill.status] ?? drill.status}
                      </span>
                    </td>
                    <td>
                      {files.map((file) => (
                        <div key={file.id} className="row-actions">
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={file.file_path}
                            label={file.file_name}
                            onError={setError}
                          />
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => handleDeleteEvidence(file.id)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      {files.length === 0 && (
                        <span className="table-secondary">Sin evidencia</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => setDrillDialog({ open: true, drill })}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() =>
                            openEvidence(
                              'drill',
                              drill.id,
                              drill.drill_type === 'emergencia_real'
                                ? 'real_emergency_evidence'
                                : 'drill_evidence',
                              `Evidencia · ${drill.title}`,
                              `${drill.site_name} · ${DRILL_TYPE_LABELS[drill.drill_type]}`,
                            )
                          }
                        >
                          Subir evidencia
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {drills.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay simulacros ni emergencias registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {evidence.length > 0 && (
        <div className="form-section">
          <div className="form-section-heading">
            <h3>Evidencias cargadas</h3>
            <p>Actas, certificados y soportes de simulacros o emergencias.</p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Tipo</th>
                  <th>Colaborador</th>
                  <th>Vigencia</th>
                  <th>Archivo</th>
                </tr>
              </thead>
              <tbody>
                {evidence.map((file) => (
                  <tr key={file.id}>
                    <td>{file.title}</td>
                    <td>
                      {EVIDENCE_TYPE_LABELS[file.evidence_type] ??
                        file.evidence_type}
                    </td>
                    <td>{file.employee_name ?? '—'}</td>
                    <td>
                      {file.issued_at ? formatDate(file.issued_at) : '—'}
                      {file.expires_at
                        ? ` → ${formatDate(file.expires_at)}`
                        : ''}
                    </td>
                    <td>
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={file.file_path}
                        label={file.file_name}
                        onError={setError}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EmergencyPlanDialog
        open={planDialog.open}
        plan={planDialog.plan}
        sites={sites}
        onClose={() => setPlanDialog({ open: false, plan: null })}
        onSaved={(message) => {
          setSuccess(message);
          setPlanDialog({ open: false, plan: null });
        }}
      />
      <EmergencyBrigadeDialog
        open={brigadeDialog.open}
        brigade={brigadeDialog.brigade}
        sites={sites}
        plans={plans}
        onClose={() => setBrigadeDialog({ open: false, brigade: null })}
        onSaved={(message) => {
          setSuccess(message);
          setBrigadeDialog({ open: false, brigade: null });
        }}
      />
      <EmergencyMemberDialog
        open={memberDialog.open}
        brigadeId={memberDialog.brigadeId}
        member={memberDialog.member}
        employees={employees}
        onClose={() =>
          setMemberDialog({ open: false, brigadeId: '', member: null })
        }
        onSaved={(message) => {
          setSuccess(message);
          setMemberDialog({ open: false, brigadeId: '', member: null });
        }}
      />
      <EmergencyDrillDialog
        open={drillDialog.open}
        drill={drillDialog.drill}
        sites={sites}
        plans={plans}
        brigades={brigades}
        onClose={() => setDrillDialog({ open: false, drill: null })}
        onSaved={(message) => {
          setSuccess(message);
          setDrillDialog({ open: false, drill: null });
        }}
      />
      <EmergencyEvidenceDialog
        open={evidenceDialog.open}
        targetType={evidenceDialog.targetType}
        targetId={evidenceDialog.targetId}
        evidenceType={evidenceDialog.evidenceType}
        defaultTitle={evidenceDialog.defaultTitle}
        subtitle={evidenceDialog.subtitle}
        onClose={() => setEvidenceDialog(EMPTY_EVIDENCE)}
        onSaved={(message) => {
          setSuccess(message);
          setEvidenceDialog(EMPTY_EVIDENCE);
        }}
      />
    </section>
  );
}
