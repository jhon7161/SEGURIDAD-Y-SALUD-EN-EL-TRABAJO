import { AnnualReviews } from '../sst/AnnualReviews';
import { ModuleTabs, ModuleTabsShell, useModuleTab } from '../../../components/ModuleTabs';
import { confirmAction } from '../../../lib/confirm';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useDeleteEmergencyContactMutation,
  useDeleteEmergencyEvidenceMutation,
  useDeleteEmergencyMemberMutation,
  useGetEmergencyContactsQuery,
  useGetEmergencyOverviewQuery,
  useGetEmployeesQuery,
  useGetSstEquipmentQuery,
  useGetTenantSitesQuery,
  type EmergencyBrigade,
  type EmergencyBrigadeType,
  type EmergencyContact,
  type EmergencyContactType,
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
import { EmergencyContactDialog } from './EmergencyContactDialog';
import { EmergencyDrillDialog } from './EmergencyDrillDialog';
import { EmergencyEvidenceDialog } from './EmergencyEvidenceDialog';
import { EmergencyMemberDialog } from './EmergencyMemberDialog';
import { EmergencyPlanDialog } from './EmergencyPlanDialog';
import { EquipmentExpirationsPanel } from '../sst/EquipmentExpirationsPanel';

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

const CONTACT_TYPE_LABELS: Record<EmergencyContactType, string> = {
  arl: 'ARL',
  eps: 'EPS',
  bomberos: 'Bomberos',
  policia: 'Policía',
  ambulancia: 'Ambulancia',
  defensa_civil: 'Defensa civil',
  interno: 'Contacto interno',
  otro: 'Otro',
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

const tabs = [
  { id: 'plan', label: 'Plan de emergencias' },
  { id: 'threat', label: 'Amenazas' },
] as const;

export function TenantEmergencyPage() {
  const [tab, change] = useModuleTab<'plan' | 'threat'>(tabs, 'plan');
  return (
    <ModuleTabsShell className="module-page">
      <ModuleTabs label="Emergencias" items={tabs} active={tab} onChange={change} />
      {tab === 'threat' ? <AnnualReviews kind="threat" /> : <EmergencyPlanContent />}
    </ModuleTabsShell>
  );
}

function EmergencyPlanContent() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const [siteFilter, setSiteFilter] = useState('');
  const { data, isError } = useGetEmergencyOverviewQuery(
    siteFilter ? { site_id: siteFilter } : undefined,
  );
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: contactsData } = useGetEmergencyContactsQuery();
  const { data: equipmentData } = useGetSstEquipmentQuery({});
  const [deleteMember] = useDeleteEmergencyMemberMutation();
  const [deleteEvidence] = useDeleteEmergencyEvidenceMutation();
  const [deleteContact] = useDeleteEmergencyContactMutation();
  const [contactDialog, setContactDialog] = useState<{
    open: boolean;
    contact: EmergencyContact | null;
  }>({ open: false, contact: null });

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
  const [openBrigadeId, setOpenBrigadeId] = useState<string | null>(null);
  const [drillDialog, setDrillDialog] = useState<{
    open: boolean;
    drill: EmergencyDrill | null;
    initialType?: EmergencyDrillType;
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
  const contacts = contactsData?.items ?? [];
  const equipment = equipmentData?.items ?? [];
  const emergencyEquipment = equipment.filter((item) =>
    /extintor|botiqu|camilla|gabinete|hidrante|derrame|kit|especial|detector|dea|desfibrilador/i.test(
      `${item.name} ${item.category ?? ''}`,
    ),
  );
  const countEquipment = (pattern: RegExp) =>
    emergencyEquipment.filter((item) =>
      pattern.test(`${item.name} ${item.category ?? ''}`),
    ).length;
  const executedSimulacros = drills.filter(
    (drill) =>
      drill.drill_type === 'simulacro' && drill.status === 'executed',
  ).length;
  const plannedSimulacros = drills.filter(
    (drill) => drill.drill_type === 'simulacro' && drill.status === 'planned',
  ).length;
  const realEmergencies = drills.filter(
    (drill) => drill.drill_type === 'emergencia_real',
  ).length;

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
      !await confirmAction(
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

  async function handleDeleteContact(contact: EmergencyContact) {
    if (
      !(await confirmAction(
        `¿Eliminar la línea de emergencia "${contact.name}"?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteContact(contact.id).unwrap();
      setSuccess('Línea de emergencia eliminada.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar la línea.'));
    }
  }

  async function handleDeleteEvidence(id: string) {    if (!await confirmAction('¿Eliminar esta evidencia?')) return;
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
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          {canManage && (
            <>
              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setBrigadeDialog({ open: true, brigade: null })
                }
              >
                Nueva brigada
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setDrillDialog({
                    open: true,
                    drill: null,
                    initialType: 'simulacro',
                  })
                }
              >
                Registrar simulacro
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setDrillDialog({
                    open: true,
                    drill: null,
                    initialType: 'emergencia_real',
                  })
                }
              >
                Registrar evento real
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => setPlanDialog({ open: true, plan: null })}
              >
                Nuevo plan
              </button>
            </>
          )}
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
          <strong className="stat-value">{executedSimulacros}</strong>
          <span className="stat-hint">
            {plannedSimulacros} simulacro(s) programado(s)
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Emergencias reales</span>
          <strong className="stat-value">{realEmergencies}</strong>
          <span className="stat-hint">Eventos ocurridos y documentados</span>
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
                    <span className={statusBadge(brigade.status)}>
                      {brigade.status === 'active'
                        ? 'Activa'
                        : brigade.status === 'inactive'
                          ? 'Inactiva'
                          : 'Borrador'}
                    </span>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      aria-expanded={openBrigadeId === brigade.id}
                      onClick={() =>
                        setOpenBrigadeId((current) =>
                          current === brigade.id ? null : brigade.id,
                        )
                      }
                    >
                      {openBrigadeId === brigade.id
                        ? 'Cerrar brigada'
                        : 'Abrir brigada'}
                    </button>
                  </div>
                </div>
                {openBrigadeId === brigade.id && (
                  <>
                    <div className="row-actions" style={{ marginBottom: 8 }}>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          setBrigadeDialog({ open: true, brigade })
                        }
                      >
                        Editar brigada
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
                        Acta de conformación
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
                  </>
                )}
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

      <div className="form-section" id="recursos-emergencia">
        <div className="form-section-heading">
          <h3>Recursos y líneas para atender la emergencia</h3>
          <p>
            Extintores, botiquines, camillas, gabinetes, kits de derrames,
            equipos especiales y teléfonos de emergencia en un solo lugar.
          </p>
        </div>
        <div className="stats-grid" style={{ paddingBottom: 12 }}>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Extintores</span>
            <strong className="stat-value">
              {countEquipment(/extintor/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=extintores"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Botiquines</span>
            <strong className="stat-value">
              {countEquipment(/botiqu/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=botiquines"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Camillas</span>
            <strong className="stat-value">
              {countEquipment(/camilla/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=camillas"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Gabinetes e hidrantes</span>
            <strong className="stat-value">
              {countEquipment(/gabinete|hidrante|manguera/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=gabinetes"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Kits de derrames</span>
            <strong className="stat-value">
              {countEquipment(/derrame|kit/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=derrames"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Equipos especiales</span>
            <strong className="stat-value">
              {countEquipment(/especial|detector|dea|desfibrilador/i)}
            </strong>
            <Link
              to="/app/sst/inspecciones?type=especiales"
              className="button button--ghost button--small"
            >
              Inspeccionar
            </Link>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Líneas registradas</span>
            <strong className="stat-value">{contacts.length}</strong>
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() =>
                  setContactDialog({ open: true, contact: null })
                }
              >
                Agregar línea
              </button>
            )}
          </article>
        </div>

        <EquipmentExpirationsPanel canManage={canManage} />

        {contacts.length === 0 ? (
          <p className="table-secondary">
            Aún no hay líneas de emergencia. Agrega ARL, EPS, ambulancia,
            bomberos, policía y contactos internos.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Nombre</th>
                  <th>Sede</th>
                  <th>Teléfono</th>
                  <th>Disponibilidad</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact.id}>
                    <td>
                      <span className="badge badge--sst">
                        {CONTACT_TYPE_LABELS[contact.contact_type] ??
                          contact.contact_type}
                      </span>
                    </td>
                    <td>
                      <div className="table-primary">{contact.name}</div>
                      {contact.notes && (
                        <div className="table-secondary">{contact.notes}</div>
                      )}
                    </td>
                    <td>{contact.site_name ?? 'Toda la empresa'}</td>
                    <td>
                      <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>
                        {contact.phone}
                      </a>
                    </td>
                    <td>
                      {contact.available_24h ? '24 horas' : 'Horario laboral'}
                    </td>
                    <td>
                      {canManage && (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() =>
                              setContactDialog({ open: true, contact })
                            }
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDeleteContact(contact)}
                          >
                            Eliminar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EmergencyContactDialog
        key={contactDialog.contact?.id ?? (contactDialog.open ? 'new' : 'closed')}
        open={contactDialog.open}
        contact={contactDialog.contact}
        sites={sites}
        onClose={() => setContactDialog({ open: false, contact: null })}
        onSaved={(message) => {
          setSuccess(message);
          setContactDialog({ open: false, contact: null });
        }}
      />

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
        initialType={drillDialog.initialType}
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
