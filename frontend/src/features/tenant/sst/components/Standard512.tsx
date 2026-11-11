import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { OpenFileButton } from '../../OpenFileButton';
import {
  useGetEmergencyOverviewQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('5.1.2');

const BRIGADE_TYPE_LABELS: Record<string, string> = {
  evacuacion: 'Evacuación',
  primeros_auxilios: 'Primeros auxilios',
  contra_incendios: 'Contra incendios',
  comunicaciones: 'Comunicaciones',
  rescate: 'Rescate',
  mixta: 'Mixta',
  otra: 'Otra',
};

const BRIGADE_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  active: 'Activa',
  inactive: 'Inactiva',
};

const MEMBER_ROLE_LABELS: Record<string, string> = {
  jefe_brigada: 'Jefe de brigada',
  subjefe: 'Subjefe',
  coordinador: 'Coordinador',
  brigadista: 'Brigadista',
  suplente: 'Suplente',
};

function formatDate(value: string | null): string {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(
    new Date(value),
  );
}

export function Standard512(props: StandardComponentProps) {
  const { data: emergency } = useGetEmergencyOverviewQuery();

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!emergency) return [];
    const evidence = emergency.evidence;
    const activeDrills = emergency.drills.filter(
      (drill) => drill.status === 'executed' && drill.executed_at,
    );
    return emergency.members
      .filter((member) => member.status === 'active')
      .map((member) => {
        const brigade = emergency.brigades.find(
          (item) => item.id === member.brigade_id,
        );
        const certificates = evidence
          .filter(
            (item) =>
              item.member_id === member.id &&
              item.evidence_type === 'course_certificate',
          )
          .sort((a, b) =>
            (b.issued_at ?? '').localeCompare(a.issued_at ?? ''),
          );
        const lastDrill = activeDrills
          .filter(
            (drill) =>
              drill.brigade_id === member.brigade_id || !drill.brigade_id,
          )
          .sort((a, b) =>
            (b.executed_at ?? '').localeCompare(a.executed_at ?? ''),
          )[0];
        return {
          id: newMatrixRowId(),
          source_ref: `emergency-member:${member.id}`,
          cells: {
            member: member.employee_name,
            role: `${MEMBER_ROLE_LABELS[member.role] ?? member.role} · ${member.brigade_name}`,
            training_date:
              certificates[0]?.issued_at ?? member.start_date ?? '',
            training_hours: '',
            equipment: `${BRIGADE_TYPE_LABELS[brigade?.brigade_type ?? 'otra'] ?? 'Brigada'}${brigade?.notes ? ` · ${brigade.notes}` : ''}`,
            drill_date: lastDrill?.executed_at ?? '',
            evidence: `${member.certificate_count} certificado(s)${
              member.next_certificate_expiry
                ? ` · próximo vencimiento ${formatDate(member.next_certificate_expiry)}`
                : ''
            }`,
          },
        };
      });
  }, [emergency]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Brigadas desde Emergencias">
        Las brigadas, sus integrantes, roles, certificados y actas se toman del
        módulo de Emergencias. Revisa la matriz y guarda el avance.{' '}
        <Link to="/app/sst/emergencias">Abrir Emergencias</Link>.
      </Alert>

      {emergency?.brigades.length ? (
        <div className="emergency-brigade-summary">
          {emergency.brigades.map((brigade) => {
            const act = emergency.evidence.find(
              (item) =>
                item.brigade_id === brigade.id &&
                item.evidence_type === 'brigade_act',
            );
            const memberCount = emergency.members.filter(
              (member) =>
                member.brigade_id === brigade.id && member.status === 'active',
            ).length;
            return (
              <div key={brigade.id} className="emergency-brigade-summary__item">
                <div>
                  <span className="stat-label">
                    {BRIGADE_TYPE_LABELS[brigade.brigade_type] ??
                      brigade.brigade_type}
                  </span>
                  <strong>{brigade.name}</strong>
                  <span className="table-secondary">
                    {brigade.site_name} ·{' '}
                    {BRIGADE_STATUS_LABELS[brigade.status] ?? brigade.status} ·{' '}
                    {memberCount} integrante(s)
                  </span>
                  {brigade.plan_title && (
                    <span className="table-secondary">
                      Plan: {brigade.plan_title}
                    </span>
                  )}
                </div>
                <div>
                  {act ? (
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={act.file_path}
                      label={`Acta: ${act.file_name}`}
                    />
                  ) : (
                    <span className="table-secondary">Sin acta cargada</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="table-secondary">
          Aún no hay brigadas registradas en Emergencias.
        </p>
      )}

      <div className="emergency-standard-kpis">
        <span className="badge badge--none">
          {emergency?.summary.active_brigades ?? 0} brigada(s) activa(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.active_members ?? 0} brigadista(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.certificates ?? 0} certificado(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.expiring_certificates ?? 0} por vencer
        </span>
        <span className="badge badge--none">
          {emergency?.summary.executed_drills ?? 0} simulacro(s)
        </span>
      </div>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="las brigadas y sus integrantes"
    />
  );
}
