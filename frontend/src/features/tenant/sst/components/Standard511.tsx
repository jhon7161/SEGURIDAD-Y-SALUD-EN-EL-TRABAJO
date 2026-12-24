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

const template = getStandardMatrixTemplate('5.1.1');

const PLAN_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  approved: 'Aprobado',
  active: 'Vigente',
  archived: 'Archivado',
};

const DRILL_STATUS_LABELS: Record<string, string> = {
  planned: 'Programado',
  executed: 'Ejecutado',
  cancelled: 'Cancelado',
};

const EMERGENCY_PLAN_ASPECTS = [
  'Identificar sistemáticamente las amenazas de la empresa.',
  'Identificar los recursos disponibles y las capacidades de apoyo.',
  'Analizar la vulnerabilidad frente a las amenazas identificadas.',
  'Valorar y evaluar los riesgos según trabajadores, bienes y servicios.',
  'Diseñar e implementar procedimientos para prevenir y controlar las amenazas priorizadas.',
  'Formular el plan de emergencia para eventos potencialmente desastrosos.',
  'Asignar los recursos para implementar los programas y acciones.',
  'Implementar acciones para reducir la vulnerabilidad de la empresa.',
  'Informar, capacitar y entrenar a todos los trabajadores.',
  'Realizar simulacros como mínimo una vez al año.',
  'Conformar, capacitar, entrenar y dotar la brigada de emergencias.',
  'Inspeccionar con la periodicidad definida los equipos de emergencia.',
  'Desarrollar planes de ayuda mutua y articulación con el entorno.',
];

function formatDate(value: string | null): string {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(
    new Date(value),
  );
}

export function Standard511(props: StandardComponentProps) {
  const { data: emergency } = useGetEmergencyOverviewQuery();

  const activePlan = useMemo(() => {
    const plans = emergency?.plans ?? [];
    return (
      plans.find((plan) => plan.status === 'active') ??
      plans.find((plan) => plan.status === 'approved') ??
      plans[0] ??
      null
    );
  }, [emergency?.plans]);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!emergency) return [];
    const rows: SstMatrixRow[] = [];
    for (const plan of emergency.plans) {
      if (plan.status === 'archived') continue;
      rows.push({
        id: newMatrixRowId(),
        source_ref: `emergency-plan:${plan.id}`,
        cells: {
          threat: `Plan de emergencias: ${plan.title}`,
          vulnerability: `Alcance: ${plan.scope ?? 'Toda la sede'} · ${plan.site_name}`,
          probability: 'Media',
          impact: 'Alto',
          controls:
            `Objetivos: ${plan.objectives ?? 'Sin objetivos registrados.'} ` +
            `Responsabilidades: ${plan.responsibilities ?? 'Sin responsables registrados.'}`,
          responsible: 'Responsable SST y brigada de emergencias',
          review_date: plan.review_date ?? plan.effective_date ?? '',
          evidence: plan.document_name ?? `Plan ${plan.version} · ${PLAN_STATUS_LABELS[plan.status] ?? plan.status}`,
        },
      });
    }
    for (const drill of emergency.drills) {
      if (drill.status === 'cancelled') continue;
      rows.push({
        id: newMatrixRowId(),
        source_ref: `emergency-drill:${drill.id}`,
        cells: {
          threat: drill.scenario ?? drill.title,
          vulnerability: `${drill.title} · ${drill.participants_count ?? 0} participante(s) · ${DRILL_STATUS_LABELS[drill.status] ?? drill.status}`,
          probability: 'Media',
          impact: 'Alto',
          controls: `Hallazgos: ${drill.findings ?? 'Sin hallazgos.'} Acciones: ${drill.actions ?? 'Sin acciones registradas.'}`,
          responsible: drill.brigade_name ?? 'Brigada de emergencias',
          review_date: drill.executed_at ?? drill.scheduled_date ?? '',
          evidence: `${drill.evidence_count} evidencia(s) de simulacro`,
        },
      });
    }
    return rows;
  }, [emergency]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Plan y simulacros desde Emergencias">
        El plan vigente, los simulacros, las brigadas y sus evidencias se toman
        del módulo de Emergencias. Revisa y ajusta la matriz; no necesitas
        crearla desde cero.{' '}
        <Link to="/app/sst/emergencias">Abrir Emergencias</Link>.
      </Alert>

      {activePlan ? (
        <div className="emergency-standard-summary">
          <div>
            <span className="stat-label">Plan vigente</span>
            <strong>{activePlan.title}</strong>
            <span className="table-secondary">
              {activePlan.site_name} · Versión {activePlan.version} ·{' '}
              {PLAN_STATUS_LABELS[activePlan.status] ?? activePlan.status}
            </span>
          </div>
          <div>
            <span className="stat-label">Vigencia y revisión</span>
            <strong>
              {formatDate(activePlan.effective_date)} —{' '}
              {formatDate(activePlan.review_date)}
            </strong>
            <span className="table-secondary">
              {activePlan.approved_at
                ? `Aprobado: ${formatDate(activePlan.approved_at)}`
                : 'Pendiente de aprobación'}
            </span>
          </div>
          <div>
            <span className="stat-label">Alcance</span>
            <p>{activePlan.scope ?? 'Toda la empresa.'}</p>
          </div>
          <div>
            <span className="stat-label">Documento</span>
            {activePlan.document_path ? (
              <OpenFileButton
                bucket="sst-evidence"
                path={activePlan.document_path}
                label={activePlan.document_name ?? 'Abrir plan'}
              />
            ) : (
              <span className="table-secondary">Sin PDF cargado</span>
            )}
          </div>
        </div>
      ) : (
        <p className="table-secondary">
          Aún no hay un plan de emergencias registrado.
        </p>
      )}

      <details className="legal-catalog__glossary" style={{ margin: 0 }}>
        <summary>
          <span>
            <strong>Contenido mínimo del plan de emergencias</strong>
            <span className="table-secondary">
              Artículo 2.2.4.6.25 · 13 aspectos
            </span>
          </span>
          <span className="badge badge--none">
            {EMERGENCY_PLAN_ASPECTS.length} aspectos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <ul className="standard-doc-checklist">
            {EMERGENCY_PLAN_ASPECTS.map((aspect) => (
              <li key={aspect}>{aspect}</li>
            ))}
          </ul>
        </div>
      </details>

      <div className="emergency-standard-kpis">
        <span className="badge badge--none">
          {emergency?.summary.plans ?? 0} plan(es)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.active_brigades ?? 0} brigada(s) activa(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.active_members ?? 0} brigadista(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.executed_drills ?? 0} simulacro(s) ejecutado(s)
        </span>
        <span className="badge badge--none">
          {emergency?.summary.evidence ?? 0} evidencia(s)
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
      seedLabel="el plan de emergencias y los simulacros"
    />
  );
}
