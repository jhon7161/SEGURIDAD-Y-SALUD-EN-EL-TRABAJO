import { evidenceStatus } from './evidenceStatus';
import {
  useGetSstCourseRosterQuery,
  useGetSstResponsibilitiesQuery,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import { STANDARD_GUIDANCE } from './standardGuidance.generated';
import { standardLegalReferences } from './standardLegalBasis';

interface StandardRecordStatusProps {
  workspace: SstStandardWorkspaceResponse;
}

export function StandardRecordStatus({ workspace }: StandardRecordStatusProps) {
  const record = workspace.record;
  const payloadResponsible =
    typeof record?.payload?.responsible_name === 'string' &&
    record.payload.responsible_name.trim().length > 0;
  // El responsable del estándar se hereda del responsable vigente del SG-SST
  // (1.1.1) y se muestra sin exigir que el usuario lo guarde primero.
  const { data: responsibilities } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });
  const activeResponsible = responsibilities?.items.find(
    (item) => item.status === 'active',
  );
  const hasSavedResponsible = Boolean(
    record?.responsible_user_id ||
      record?.responsible_employee_id ||
      payloadResponsible,
  );
  const responsibleIsAutomatic = !hasSavedResponsible && Boolean(activeResponsible);
  const isCourseStandard = workspace.standard.code === '1.2.3';
  const { data: courseRoster } = useGetSstCourseRosterQuery(
    { year: workspace.year },
    { skip: !isCourseStandard },
  );
  const courseTotal = courseRoster?.summary.total ?? 0;
  const approvedCourses = courseRoster?.summary.approved ?? 0;
  const courseRosterComplete =
    courseTotal > 0 && approvedCourses === courseTotal;
  const items: Array<{ label: string; done: boolean; targetId?: string }> = [
    { label: 'Registro creado', done: Boolean(record) },
    {
      label: responsibleIsAutomatic
        ? 'Responsable definido · automático'
        : 'Responsable definido',
      done: hasSavedResponsible || Boolean(activeResponsible),
      targetId: 'standard-meta-section',
    },
    {
      label: isCourseStandard ? 'Certificados aprobados' : 'PDF vigente y admisible',
      done: isCourseStandard
        ? courseRosterComplete
        : workspace.evidence.some(item => evidenceStatus(item).eligible && item.year === workspace.year && Boolean(item.file_path)),
      targetId: isCourseStandard
        ? 'course-review-title'
        : 'standard-evidence-button',
    },
    {
      label: 'Plazo definido',
      done: Boolean(record?.due_date),
      targetId: 'standard-meta-section',
    },
    {
      label: 'Marcado completo',
      done: record?.status === 'complete' || record?.status === 'verified',
    },
  ];
  const doneCount = items.filter((item) => item.done).length;
  const progressPct = Math.round((doneCount / items.length) * 100);

  function jumpToTarget(targetId?: string) {
    if (!targetId) return;
    const element = document.getElementById(targetId);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <div className="standard-status" aria-label="Estado del registro">
      <div className="standard-status__summary">
        <span className="standard-status__count">
          {doneCount} de {items.length} pasos
        </span>
        <div className="standard-status__track" aria-hidden="true">
          <div
            className={`standard-status__fill${doneCount === items.length ? ' standard-status__fill--complete' : ''}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
      <ul className="standard-status__list">
        {items.map((item) => (
          <li
            key={item.label}
            className={`standard-status__item${item.done ? ' standard-status__item--done' : ''}${item.targetId ? ' standard-status__item--link' : ''}`}
            onClick={
              item.targetId ? () => jumpToTarget(item.targetId) : undefined
            }
            title={
              item.targetId
                ? `Ir a ${item.label.toLowerCase()}`
                : undefined
            }
          >
            <span aria-hidden="true">{item.done ? '✓' : '○'}</span>
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StandardLegalCard({ workspace }: StandardRecordStatusProps) {
  const code = workspace.standard.code;
  const guidance = STANDARD_GUIDANCE.find((item) => item.code === code);
  const criterion =
    workspace.standard.verification_criteria ?? guidance?.verificationCriteria ?? null;
  const references = standardLegalReferences(code);

  return (
    <details className="standard-legal">
      <summary>
        <span>Base normativa y criterio de verificación</span>
        <span className="table-secondary">{references.length} referencias</span>
      </summary>
      <div className="standard-legal__body">
        {criterion && (
          <div>
            <span className="stat-label">Criterio de verificación</span>
            <p>{criterion}</p>
          </div>
        )}
        <div>
          <span className="stat-label">Normas de referencia</span>
          <ul>
            {references.map((reference) => (
              <li key={reference}>{reference}</li>
            ))}
          </ul>
        </div>
        {guidance?.frequency && (
          <div>
            <span className="stat-label">Periodicidad orientativa</span>
            <p>{guidance.frequency}</p>
          </div>
        )}
        <p className="standard-legal__note">
          Referencias de orientación. Verifica artículos, plazos y vigencia con
          tu asesor SST antes de una visita de inspección.
        </p>
      </div>
    </details>
  );
}
