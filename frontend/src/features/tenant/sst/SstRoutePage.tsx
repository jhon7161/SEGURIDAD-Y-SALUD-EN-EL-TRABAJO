import { currentYear } from '../../../lib/year';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  useGetSstCampaignQuery,
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import { SstImplementationRoutePage } from './SstImplementationRoutePage';
import { SstMonthlyRoundPage } from './SstMonthlyRoundPage';
import { SstRouteProgressView } from './SstRouteProgressView';
import type { PlanningStepStatus } from './planning';
import { useSstPlanningContext } from './useSstPlanningContext';
import {
  SST_LEGAL_OBLIGATION_PHASES,
  SST_LEGAL_OBLIGATIONS,
  type SstLegalPhase,
} from './sstLegalCatalog';

const CURRENT_YEAR = currentYear;
const CURRENT_MONTH = new Date().getMonth() + 1;

const PHASE_MODULES: Record<
  SstLegalPhase,
  Array<{ label: string; to: string }>
> = {
  planear: [],
  hacer: [
    { label: 'Inspecciones', to: '/app/sst/inspecciones' },
    { label: 'Emergencias', to: '/app/sst/emergencias' },
    { label: 'EPP', to: '/app/sst/operacion/epp?tab=inventory' },
  ],
  verificar: [
    { label: 'Indicadores', to: '/app/sst?seccion=mediciones' },
    { label: 'Auditoría', to: '/app/sst?seccion=auditoria' },
  ],
  actuar: [
    { label: 'Acciones de mejora', to: '/app/sst/mejora?type=mejora' },
    { label: 'Investigación AT/EL', to: '/app/sst/mejora?type=atel' },
  ],
};

const PHASES: Array<{
  key: SstLegalPhase;
  label: string;
  articles: string;
  description: string;
}> = [
  {
    key: 'planear',
    label: 'Planear',
    articles: 'Arts. 2.2.4.6.1 a 2.2.4.6.18',
    description:
      'Política, organización, responsabilidades, capacitación, documentación, comunicación, identificación de peligros, evaluación inicial y planificación anual.',
  },
  {
    key: 'hacer',
    label: 'Hacer',
    articles: 'Arts. 2.2.4.6.23 a 2.2.4.6.28',
    description:
      'Aplicación del SG-SST: gestión de peligros y controles, plan de emergencias, gestión del cambio, adquisiciones, contratación y ejecución mensual.',
  },
  {
    key: 'verificar',
    label: 'Verificar',
    articles: 'Arts. 2.2.4.6.19 a 2.2.4.6.22 y 2.2.4.6.29 a 2.2.4.6.31',
    description:
      'Indicadores, evaluación del desempeño, autoevaluación, auditoría anual y revisión por la alta dirección.',
  },
  {
    key: 'actuar',
    label: 'Actuar',
    articles: 'Arts. 2.2.4.6.32 a 2.2.4.6.34',
    description:
      'Investigación de incidentes, accidentes y enfermedades laborales; acciones preventivas, correctivas y mejora continua.',
  },
];

const LEGACY_VIEW_TO_PHASE: Record<string, SstLegalPhase> = {
  preparacion: 'planear',
  mes: 'hacer',
  progreso: 'verificar',
};

const STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

const STATUS_CLASSES: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'badge badge--self-pending',
  compliant: 'badge badge--self-compliant',
  partial: 'badge badge--self-partial',
  non_compliant: 'badge badge--self-non-compliant',
  not_applicable: 'badge badge--self-na',
};

const PLANNING_STATUS_LABEL: Record<PlanningStepStatus, string> = {
  complete: 'Completo',
  in_progress: 'En curso',
  pending: 'Pendiente',
  warning: 'Por alinear',
};

const PLANNING_STATUS_CLASS: Record<PlanningStepStatus, string> = {
  complete: 'badge badge--self-compliant',
  in_progress: 'badge badge--self-partial',
  pending: 'badge badge--self-pending',
  warning: 'badge badge--self-non-compliant',
};

function mergePlanningStatuses(
  statuses: PlanningStepStatus[],
): PlanningStepStatus {
  if (statuses.every((status) => status === 'complete')) return 'complete';
  if (statuses.some((status) => status === 'warning')) return 'warning';
  if (statuses.some((status) => status === 'in_progress')) return 'in_progress';
  return 'pending';
}

function standardsPlanningStatus(
  codes: string[],
  statuses: Map<string, SstSelfAssessmentItemStatus>,
): PlanningStepStatus {
  const values = codes.map((code) => statuses.get(code));
  const present = values.filter(
    (value): value is SstSelfAssessmentItemStatus => Boolean(value),
  );
  if (present.length === 0) return 'pending';
  if (
    present.some(
      (value) => value === 'non_compliant' || value === 'partial',
    )
  ) {
    return 'warning';
  }
  if (values.some((value) => !value || value === 'pending')) {
    return present.some(
      (value) => value === 'compliant' || value === 'not_applicable',
    )
      ? 'in_progress'
      : 'pending';
  }
  return 'complete';
}

function standardStatusLabel(
  status: SstSelfAssessmentItemStatus | undefined,
): string {
  return status ? STATUS_LABELS[status] : 'Sin evaluar';
}

function isDoneStatus(status: string): boolean {
  return status === 'completed' || status === 'not_applicable';
}

function isDone(status: string): boolean {
  return isDoneStatus(status);
}

function isDoneStandard(status?: SstSelfAssessmentItemStatus): boolean {
  return status === 'compliant' || status === 'not_applicable';
}

function obligationState(
  codes: string[],
  statuses: Map<string, SstSelfAssessmentItemStatus>,
): {
  label: string;
  className: string;
  met: boolean;
  evaluable: boolean;
} {
  if (codes.length === 0) {
    return {
      label: 'Referencia',
      className: 'badge badge--none',
      met: false,
      evaluable: false,
    };
  }
  const values = codes
    .map((code) => statuses.get(code))
    .filter((value): value is SstSelfAssessmentItemStatus => Boolean(value));
  if (values.length === 0) {
    return {
      label: 'Sin evaluar',
      className: 'badge badge--pending',
      met: false,
      evaluable: true,
    };
  }
  if (values.some((value) => value === 'non_compliant')) {
    return {
      label: STATUS_LABELS.non_compliant,
      className: STATUS_CLASSES.non_compliant,
      met: false,
      evaluable: true,
    };
  }
  if (values.some((value) => value === 'partial')) {
    return {
      label: STATUS_LABELS.partial,
      className: STATUS_CLASSES.partial,
      met: false,
      evaluable: true,
    };
  }
  if (values.some((value) => value === 'pending')) {
    return {
      label: STATUS_LABELS.pending,
      className: STATUS_CLASSES.pending,
      met: false,
      evaluable: true,
    };
  }
  return {
    label: 'Cumple',
    className: STATUS_CLASSES.compliant,
    met: true,
    evaluable: true,
  };
}

interface SstRoutePageProps {
  year?: number;
  month?: number;
  siteId?: string;
  phaseModules?: Partial<Record<SstLegalPhase, ReactNode>>;
  phaseExtras?: Partial<Record<SstLegalPhase, ReactNode>>;
  phaseAlerts?: Partial<Record<SstLegalPhase, ReactNode>>;
}

export function SstRoutePage({
  year: yearProp,
  month: monthProp,
  siteId,
  phaseModules,
  phaseExtras,
  phaseAlerts,
}: SstRoutePageProps = {}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedStage, setSelectedStage] = useState<{
    phase: SstLegalPhase;
    stage: string;
  } | null>(null);
  const isLegacyRuta = location.pathname.endsWith('/ruta');
  const isLegacyRonda = location.pathname.endsWith('/ronda-mensual');
  const isLegacyCampana = location.pathname.endsWith('/campana');
  const legacyRedirect = isLegacyRuta || isLegacyRonda || isLegacyCampana;
  const legacyPhase: SstLegalPhase | undefined = isLegacyRonda
    ? 'hacer'
    : undefined;
  const year =
    yearProp ?? (Number(searchParams.get('year')) || CURRENT_YEAR);
  const month =
    monthProp ?? (Number(searchParams.get('month')) || CURRENT_MONTH);
  const site = siteId ?? searchParams.get('site') ?? '';

  const campaign = useGetSstCampaignQuery(
    { year, month },
    { skip: legacyRedirect, refetchOnMountOrArgChange: true },
  );
  const assessment = useGetSstSelfAssessmentQuery(
    { year },
    { skip: legacyRedirect },
  );
  const planning = useSstPlanningContext(year, {
    from: 'consolidado',
    section: 'direccion',
  });

  const onboarding = campaign.data?.onboarding ?? [];
  const monthly = campaign.data?.monthly ?? [];
  const inspection = campaign.data?.inspection_round;
  const onboardingDone = onboarding.filter((mission) =>
    isDone(mission.status),
  ).length;
  const monthlyDone = monthly.filter((mission) => isDone(mission.status)).length;
  const onboardingComplete =
    onboarding.length > 0 && onboardingDone === onboarding.length;
  const assessmentItems = assessment.data?.items ?? [];
  const openStandards = assessmentItems.filter(
    (item) => !isDoneStandard(item.status),
  ).length;
  const totalStandards = assessmentItems.length;
  const inspectionDone = inspection?.completed ?? 0;
  const inspectionTotal = inspection?.total ?? 0;
  const nextMission = campaign.data?.next_mission ?? null;

  const standardStatus = useMemo(() => {
    const map = new Map<string, SstSelfAssessmentItemStatus>();
    for (const item of assessmentItems) {
      map.set(item.code, item.status);
    }
    return map;
  }, [assessmentItems]);

  const requestedPhase = searchParams.get('fase');
  const requestedVista = searchParams.get('vista');
  const validPhase = PHASES.some((phase) => phase.key === requestedPhase)
    ? (requestedPhase as SstLegalPhase)
    : null;
  const legacyViewPhase = requestedVista
    ? LEGACY_VIEW_TO_PHASE[requestedVista]
    : undefined;
  const activePhase: SstLegalPhase =
    validPhase ?? legacyViewPhase ?? 'planear';
  const activePhaseIndex = PHASES.findIndex(
    (phase) => phase.key === activePhase,
  );
  const activePhaseDefinition =
    PHASES[activePhaseIndex] ?? PHASES[0];

  const phaseStats = useMemo(() => {
    const stats: Record<
      SstLegalPhase,
      { met: number; total: number; evaluable: number }
    > = {
      planear: { met: 0, total: 0, evaluable: 0 },
      hacer: { met: 0, total: 0, evaluable: 0 },
      verificar: { met: 0, total: 0, evaluable: 0 },
      actuar: { met: 0, total: 0, evaluable: 0 },
    };
    for (const obligation of SST_LEGAL_OBLIGATIONS) {
      const phase = SST_LEGAL_OBLIGATION_PHASES[obligation.id] ?? 'planear';
      const state = obligationState(obligation.standardCodes, standardStatus);
      stats[phase].total += 1;
      if (state.evaluable) {
        stats[phase].evaluable += 1;
        if (state.met) stats[phase].met += 1;
      }
    }
    return stats;
  }, [standardStatus]);

  const totalObligations = Object.values(phaseStats).reduce(
    (sum, item) => sum + item.evaluable,
    0,
  );
  const metObligations = Object.values(phaseStats).reduce(
    (sum, item) => sum + item.met,
    0,
  );
  const activeStats = phaseStats[activePhase];

  const activeObligations = useMemo(
    () =>
      SST_LEGAL_OBLIGATIONS.filter(
        (obligation) =>
          (SST_LEGAL_OBLIGATION_PHASES[obligation.id] ?? 'planear') ===
          activePhase,
      ),
    [activePhase],
  );

  const standardHref = (code: string, phase: SstLegalPhase) => {
    const params = new URLSearchParams({
      year: String(year),
      tab: 'registro',
      from: 'ruta',
      fase: phase,
    });
    if (site) params.set('site', site);
    return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
  };

  const policyStep = planning.steps.find((step) => step.code === '2.1.1');
  const objectivesStep = planning.steps.find((step) => step.code === '2.2.1');
  const evaluationStep = planning.steps.find((step) => step.code === '2.3.1');
  const planStep = planning.steps.find((step) => step.code === '2.4.1');
  const policyObjectivesStatus = mergePlanningStatuses([
    policyStep?.status ?? 'pending',
    objectivesStep?.status ?? 'pending',
  ]);
  const evaluationRiskStatus = mergePlanningStatuses([
    evaluationStep?.status ?? 'pending',
    standardsPlanningStatus(['4.1.1', '4.1.2'], standardStatus),
  ]);
  const planStatus = planStep?.status ?? 'pending';
  const trainingStatus = standardsPlanningStatus(
    ['1.2.1', '1.2.2', '1.2.3'],
    standardStatus,
  );
  const planningSummary = (summary: string | undefined) =>
    summary ?? (planning.isLoading ? 'Cargando…' : 'Sin registrar');
  const warningCode = planning.warning?.to?.match(
    /[?&]estandar=(\d+\.\d+\.\d+)/,
  )?.[1];
  const warningHref = warningCode
    ? standardHref(warningCode, 'planear')
    : planning.warning?.to;

  const monthlyStageStatus: PlanningStepStatus =
    monthly.length === 0
      ? 'pending'
      : monthlyDone === monthly.length
        ? 'complete'
        : monthlyDone > 0
          ? 'in_progress'
          : 'pending';

  interface RouteStageDefinition {
    key: string;
    label: string;
    status?: PlanningStepStatus;
    badgeLabel?: string;
    badgeClass?: string;
  }

  const obligationStageBadge = (phase: SstLegalPhase) => {
    const stats = phaseStats[phase];
    if (stats.evaluable === 0) {
      return { badgeLabel: 'Referencia', badgeClass: 'badge badge--none' };
    }
    return {
      badgeLabel: `${stats.met}/${stats.evaluable}`,
      badgeClass:
        stats.met === stats.evaluable
          ? 'badge badge--self-compliant'
          : 'badge badge--self-pending',
    };
  };

  const phaseStageDefinitions: Record<SstLegalPhase, RouteStageDefinition[]> = {
    planear: [
      {
        key: 'politica',
        label: 'Política y objetivos',
        status: policyObjectivesStatus,
      },
      {
        key: 'evaluacion',
        label: 'Evaluación inicial y GTC 45',
        status: evaluationRiskStatus,
      },
      { key: 'plan', label: 'Plan Anual', status: planStatus },
      { key: 'capacitacion', label: 'Capacitación', status: trainingStatus },
      {
        key: 'soporte',
        label: 'Soporte y configuración',
        badgeLabel: 'Consulta',
        badgeClass: 'badge badge--none',
      },
    ],
    hacer: [
      {
        key: 'mes',
        label: 'Actividades del mes',
        status: monthlyStageStatus,
      },
      {
        key: 'modulos',
        label: 'Módulos operativos',
        badgeLabel: 'Módulos',
        badgeClass: 'badge badge--none',
      },
      {
        key: 'requisitos',
        label: 'Requisitos de Hacer',
        ...obligationStageBadge('hacer'),
      },
    ],
    verificar: [
      {
        key: 'indicadores',
        label: 'Indicadores y AT/EL',
        badgeLabel: 'Módulo',
        badgeClass: 'badge badge--none',
      },
      {
        key: 'progreso',
        label: 'Mi progreso',
        badgeLabel: 'Progreso',
        badgeClass: 'badge badge--none',
      },
      {
        key: 'auditoria',
        label: 'Auditoría 7/21/60',
        badgeLabel: `${totalStandards} estándares`,
        badgeClass: 'badge badge--none',
      },
      {
        key: 'requisitos',
        label: 'Requisitos de Verificar',
        ...obligationStageBadge('verificar'),
      },
    ],
    actuar: [
      {
        key: 'acciones',
        label: 'Acciones y AT/EL',
        badgeLabel: 'Acciones',
        badgeClass: 'badge badge--none',
      },
      {
        key: 'requisitos',
        label: 'Requisitos de Actuar',
        ...obligationStageBadge('actuar'),
      },
    ],
  };

  const activeStageDefinitions = phaseStageDefinitions[activePhase];
  const requestedStage = searchParams.get('etapa');
  const defaultStageKey =
    activePhase === 'planear'
      ? (activeStageDefinitions.find(
          (stage) => stage.key !== 'soporte' && stage.status !== 'complete',
        )?.key ?? 'soporte')
      : (activeStageDefinitions[0]?.key ?? 'requisitos');
  const urlStageKey = activeStageDefinitions.some(
    (stage) => stage.key === requestedStage,
  )
    ? (requestedStage as string)
    : null;
  const activeStageKey =
    selectedStage?.phase === activePhase
      ? selectedStage.stage
      : (urlStageKey ?? defaultStageKey);

  useEffect(() => {
    setSelectedStage(null);
  }, [searchParams.get('fase'), searchParams.get('etapa')]);
  const stageBadge = (stage: RouteStageDefinition) => {
    if (stage.status) {
      return {
        label: PLANNING_STATUS_LABEL[stage.status],
        className: PLANNING_STATUS_CLASS[stage.status],
      };
    }
    return {
      label: stage.badgeLabel ?? 'Consulta',
      className: stage.badgeClass ?? 'badge badge--none',
    };
  };

  function setPhase(phase: SstLegalPhase) {
    setSelectedStage(null);
    const next = new URLSearchParams(searchParams);
    next.set('fase', phase);
    next.delete('etapa');
    next.delete('vista');
    navigate(
      {
        pathname: location.pathname,
        search: `?${next.toString()}`,
        hash: '',
      },
      { replace: true },
    );
  }

  function setStage(stageKey: string) {
    setSelectedStage({ phase: activePhase, stage: stageKey });
    const next = new URLSearchParams(searchParams);
    next.set('fase', activePhase);
    next.set('etapa', stageKey);
    next.delete('vista');
    window.history.replaceState(
      null,
      '',
      `${location.pathname}?${next.toString()}`,
    );
  }

  if (legacyRedirect) {
    const next = new URLSearchParams(searchParams);
    const mappedPhase = requestedVista
      ? LEGACY_VIEW_TO_PHASE[requestedVista]
      : undefined;
    next.delete('vista');
    if (!next.has('fase')) {
      if (mappedPhase) {
        next.set('fase', mappedPhase);
        if (requestedVista === 'progreso') next.set('etapa', 'progreso');
      } else if (legacyPhase) next.set('fase', legacyPhase);
    }
    const query = next.toString();
    return (
      <Navigate
        to={`/app/sst?seccion=ciclo${query ? `&${query}` : ''}`}
        replace
      />
    );
  }

  return (
    <section
      id="ruta-sst"
      className="sst-route-shell sst-route-shell--embedded"
      aria-labelledby="sst-route-title"
    >
      <div className="panel panel--module sst-route-shell__head">
        <div className="panel-header">
          <div>
            <span className="module-chip">
              Ruta SST · Decreto 1072 de 2015
            </span>
            <h2 id="sst-route-title">Ruta SST</h2>
            <p>
              Guía del SG-SST por fases del artículo 2.2.4.6.4. Sigue el orden
              legal y abre cada estándar en su módulo.
            </p>
          </div>
        </div>

        <div
          className="sst-route-tabs sst-route-tabs--phases"
          role="tablist"
          aria-label="Fases de la Ruta SST"
        >
          {PHASES.map((phase) => {
            const selected = activePhase === phase.key;
            const stats = phaseStats[phase.key];
            return (
              <button
                key={phase.key}
                type="button"
                role="tab"
                id={`sst-route-tab-${phase.key}`}
                aria-selected={selected}
                aria-controls="sst-route-view"
                className={`sst-route-tab${
                  selected ? ' sst-route-tab--active' : ''
                }`}
                onClick={() => setPhase(phase.key)}
              >
                <strong>{phase.label}</strong>
                <small>
                  {stats.evaluable > 0
                    ? `${stats.met}/${stats.evaluable} obligaciones`
                    : 'Marco de referencia'}
                </small>
              </button>
            );
          })}
        </div>

        <div
          className="sst-route-summary sst-route-summary--compact"
          aria-label="Resumen de la Ruta SST"
        >
          <div className="sst-route-summary__item">
            <span className="stat-label">Obligaciones</span>
            <strong>
              {metObligations}/{totalObligations}
            </strong>
            <span className="table-secondary">cumplidas</span>
          </div>
          <div className="sst-route-summary__item">
            <span className="stat-label">Estándares</span>
            <strong>{openStandards}</strong>
            <span className="table-secondary">
              por completar de {totalStandards}
            </span>
          </div>
          <div className="sst-route-summary__item">
            <span className="stat-label">Mes</span>
            <strong>
              {monthlyDone}/{monthly.length || 0}
            </strong>
            <span className="table-secondary">actividades cerradas</span>
          </div>
          <div className="sst-route-summary__item">
            <span className="stat-label">Inspecciones</span>
            <strong>
              {inspectionDone}/{inspectionTotal}
            </strong>
            <span className="table-secondary">de la ronda</span>
          </div>
          {phaseAlerts?.[activePhase] && (
            <a
              href="#sst-route-alerts"
              className="button button--ghost button--small sst-route-summary__link"
            >
              Ver alertas
            </a>
          )}
        </div>

        {campaign.isError && (
          <div className="sst-route-shell__alert">
            No se pudo cargar el resumen de la Ruta SST. Las fases internas
            conservan sus propios datos y acciones.
          </div>
        )}

        {activePhase === 'hacer' &&
          onboardingComplete &&
          nextMission &&
          !isDone(nextMission.status) && (
          <article className="sst-route-next sst-route-next--standard sst-route-shell__next">
            <div>
              <span className="eyebrow">Siguiente actividad de Hacer</span>
              <h3>{nextMission.title}</h3>
              <p>{nextMission.description}</p>
            </div>
            <div className="row-actions">
              {nextMission.action_path && (
                <Link
                  to={nextMission.action_path}
                  className="button button--primary button--small"
                >
                  Abrir módulo
                </Link>
              )}
            </div>
          </article>
        )}
      </div>

      <div
        id="sst-route-view"
        className="sst-route-view"
        role="tabpanel"
        aria-labelledby={`sst-route-tab-${activePhase}`}
      >
        <section className="sst-route-phase-intro sst-route-phase-intro--compact">
          <div>
            <span className="eyebrow">
              Fase {activePhaseIndex + 1} de {PHASES.length} ·{' '}
              {activePhaseDefinition.articles}
            </span>
            <h3>{activePhaseDefinition.label}</h3>
            <p>{activePhaseDefinition.description}</p>
          </div>
        </section>

        {phaseAlerts?.[activePhase] && (
          <div
            id="sst-route-alerts"
            className="sst-route-phase-alerts"
            aria-label={`Pendientes de ${activePhaseDefinition.label}`}
          >
            {phaseAlerts[activePhase]}
          </div>
        )}

        <div
          className="sst-route-stages"
          role="tablist"
          aria-label={`Etapas de ${activePhaseDefinition.label}`}
        >
          {activeStageDefinitions.map((stage, index) => {
            const selected = stage.key === activeStageKey;
            const badge = stageBadge(stage);
            return (
              <button
                key={stage.key}
                type="button"
                role="tab"
                id={`sst-stage-tab-${activePhase}-${stage.key}`}
                aria-selected={selected}
                aria-controls="sst-route-stage-view"
                className={`sst-route-stage-tab${
                  selected ? ' sst-route-stage-tab--active' : ''
                }`}
                onClick={() => setStage(stage.key)}
              >
                <span
                  className="sst-route-stage-tab__number"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <span className="sst-route-stage-tab__label">
                  {stage.label}
                </span>
                <span className={badge.className}>{badge.label}</span>
              </button>
            );
          })}
        </div>

        <div
          key={`${activePhase}-${activeStageKey}`}
          id="sst-route-stage-view"
          className="sst-route-stage-view"
          role="tabpanel"
          aria-labelledby={`sst-stage-tab-${activePhase}-${activeStageKey}`}
        >

        {activePhase === 'planear' && activeStageKey !== 'soporte' && (
          <section
            className="panel panel--module sst-route-planning"
            aria-labelledby="sst-route-planning-title"
          >
            <div className="sst-route-panel__head">
              <div>
                <span className="eyebrow">
                  Decreto 1072 de 2015 · Planear
                </span>
                <h3 id="sst-route-planning-title">
                  Ruta de planeación anual
                </h3>
                <p>
                  Alinea política, objetivos, GTC 45, Plan Anual y Plan de
                  Capacitación. Cada paso muestra su estado y abre el estándar
                  donde se diligencia.
                </p>
              </div>
              <span className="badge badge--sst">PHVA · Planear</span>
            </div>

            {!planning.isLoading &&
              (planning.warning ? (
                <div className="sst-route-next-step" role="status">
                  <div>
                    <span className="eyebrow">Siguiente paso de Planear</span>
                    <strong>{planning.warning.text}</strong>
                  </div>
                  {warningHref && (
                    <Link
                      to={warningHref}
                      className="button button--primary button--small"
                    >
                      {planning.warning.action ?? 'Abrir'}
                    </Link>
                  )}
                </div>
              ) : (
                <div
                  className="sst-route-next-step sst-route-next-step--ok"
                  role="status"
                >
                  <div>
                    <span className="eyebrow">Siguiente paso de Planear</span>
                    <strong>
                      Planeación alineada. Revisa el Plan Anual y el Plan de
                      Capacitación antes de pasar a Hacer.
                    </strong>
                  </div>
                </div>
              ))}

            {planning.isLoading && (
              <p className="table-secondary sst-planning-chain__loading">
                Cargando política, objetivos, evaluación inicial, GTC 45 y
                plan…
              </p>
            )}

            <ol className="sst-route-planning__steps">
              {activeStageKey === 'politica' && (
              <li
                className={`sst-route-planning-step sst-route-planning-step--${policyObjectivesStatus}`}
              >
                <div className="sst-route-planning-step__head">
                  <span
                    className="sst-route-planning-step__number"
                    aria-hidden="true"
                  >
                    1
                  </span>
                  <div>
                    <span className="eyebrow">
                      Política + objetivos · 2.1.1 / 2.2.1
                    </span>
                    <h4>Política y objetivos del SG-SST</h4>
                    <span className="sst-route-planning-step__summary">
                      Política: {planningSummary(policyStep?.summary)} ·
                      Objetivos: {planningSummary(objectivesStep?.summary)}
                    </span>
                  </div>
                  <span
                    className={PLANNING_STATUS_CLASS[policyObjectivesStatus]}
                  >
                    {PLANNING_STATUS_LABEL[policyObjectivesStatus]}
                  </span>
                </div>
                <div className="sst-route-planning-step__actions">
                  <Link
                    to={standardHref('2.1.1', 'planear')}
                    className="button button--primary button--small"
                  >
                    Abrir política (2.1.1)
                  </Link>
                  <Link
                    to={standardHref('2.2.1', 'planear')}
                    className="button button--ghost button--small"
                  >
                    Abrir objetivos (2.2.1)
                  </Link>
                </div>
                <details className="sst-route-planning-step__more">
                  <summary>Ver detalle</summary>
                  <div className="sst-route-planning-step__detail">
                    <p>
                      La política incluye los objetivos mínimos (arts.
                      2.2.4.6.5 a 2.2.4.6.7). Los objetivos se documentan con
                      indicador, meta, periodo y responsable, y orientan el Plan
                      Anual (art. 2.2.4.6.18).
                    </p>
                    <span>
                      <strong>2.1.1 Política:</strong>{' '}
                      {planningSummary(policyStep?.summary)}
                    </span>
                    <span>
                      <strong>2.2.1 Objetivos:</strong>{' '}
                      {planningSummary(objectivesStep?.summary)}
                    </span>
                  </div>
                </details>
              </li>
              )}

              {activeStageKey === 'evaluacion' && (
              <li
                className={`sst-route-planning-step sst-route-planning-step--${evaluationRiskStatus}`}
              >
                <div className="sst-route-planning-step__head">
                  <span
                    className="sst-route-planning-step__number"
                    aria-hidden="true"
                  >
                    2
                  </span>
                  <div>
                    <span className="eyebrow">
                      Evaluación inicial + GTC 45 · 2.3.1 / 4.1.1 / 4.1.2
                    </span>
                    <h4>Evaluación inicial y GTC 45</h4>
                    <span className="sst-route-planning-step__summary">
                      Evaluación inicial:{' '}
                      {planningSummary(evaluationStep?.summary)} · GTC 45:{' '}
                      {standardStatusLabel(standardStatus.get('4.1.1'))}
                    </span>
                  </div>
                  <span
                    className={PLANNING_STATUS_CLASS[evaluationRiskStatus]}
                  >
                    {PLANNING_STATUS_LABEL[evaluationRiskStatus]}
                  </span>
                </div>
                <div className="sst-route-planning-step__actions">
                  <Link
                    to={standardHref('2.3.1', 'planear')}
                    className="button button--primary button--small"
                  >
                    Abrir evaluación inicial (2.3.1)
                  </Link>
                  <Link
                    to={standardHref('4.1.1', 'planear')}
                    className="button button--ghost button--small"
                  >
                    Abrir GTC 45 (4.1.1)
                  </Link>
                </div>
                <details className="sst-route-planning-step__more">
                  <summary>Ver detalle</summary>
                  <div className="sst-route-planning-step__detail">
                    <p>
                      La evaluación inicial (art. 2.2.4.6.16) y la identificación
                      de peligros, evaluación y valoración de riesgos (art.
                      2.2.4.6.15 · GTC 45) establecen las brechas, peligros y
                      riesgos priorizados que alimentan el plan y la
                      capacitación.
                    </p>
                    <span>
                      <strong>2.3.1 Evaluación inicial:</strong>{' '}
                      {planningSummary(evaluationStep?.summary)}
                    </span>
                    <span>
                      <strong>4.1.1 GTC 45:</strong>{' '}
                      {standardStatusLabel(standardStatus.get('4.1.1'))}
                    </span>
                    <span>
                      <strong>4.1.2 Participación:</strong>{' '}
                      {standardStatusLabel(standardStatus.get('4.1.2'))}{' '}
                      <Link
                        to={standardHref('4.1.2', 'planear')}
                        className="sst-route-inline-link"
                      >
                        Abrir 4.1.2
                      </Link>
                    </span>
                  </div>
                </details>
              </li>
              )}

              {activeStageKey === 'plan' && (
              <li
                className={`sst-route-planning-step sst-route-planning-step--${planStatus}`}
              >
                <div className="sst-route-planning-step__head">
                  <span
                    className="sst-route-planning-step__number"
                    aria-hidden="true"
                  >
                    3
                  </span>
                  <div>
                    <span className="eyebrow">
                      Planificación · 2.4.1
                    </span>
                    <h4>Plan Anual de Trabajo</h4>
                    <span className="sst-route-planning-step__summary">
                      {planningSummary(planStep?.summary)}
                    </span>
                  </div>
                  <span className={PLANNING_STATUS_CLASS[planStatus]}>
                    {PLANNING_STATUS_LABEL[planStatus]}
                  </span>
                </div>
                <div className="sst-route-planning-step__actions">
                  <Link
                    to={standardHref('2.4.1', 'planear')}
                    className="button button--primary button--small"
                  >
                    Abrir Plan Anual (2.4.1)
                  </Link>
                </div>
                <details className="sst-route-planning-step__more">
                  <summary>Ver detalle</summary>
                  <div className="sst-route-planning-step__detail">
                    <p>
                      El Plan Anual de Trabajo debe permitir alcanzar los
                      objetivos del SG-SST (art. 2.2.4.6.17) y atender las
                      brechas y riesgos priorizados en la evaluación inicial y
                      la GTC 45.
                    </p>
                    <span>
                      <strong>2.4.1 Plan Anual:</strong>{' '}
                      {planningSummary(planStep?.summary)}
                    </span>
                    <span>
                      <strong>Alineación con objetivos:</strong>{' '}
                      {planning.stats.linkedToObjective} actividad(es)
                      vinculada(s) de {planning.plan.activities.length}.
                    </span>
                    <span>
                      <strong>Brechas de la evaluación inicial:</strong>{' '}
                      {planning.stats.fromEvaluation} actividad(es) originadas ·{' '}
                      {planning.stats.coveredGaps}/{planning.gaps.length}{' '}
                      brechas cubiertas.
                    </span>
                    <div className="row-actions">
                      <Link
                        to={standardHref('2.2.1', 'planear')}
                        className="button button--ghost button--small"
                      >
                        Revisar objetivos
                      </Link>
                      <Link
                        to={standardHref('2.3.1', 'planear')}
                        className="button button--ghost button--small"
                      >
                        Revisar brechas
                      </Link>
                    </div>
                  </div>
                </details>
              </li>
              )}

              {activeStageKey === 'capacitacion' && (
              <li
                className={`sst-route-planning-step sst-route-planning-step--${trainingStatus}`}
              >
                <div className="sst-route-planning-step__head">
                  <span
                    className="sst-route-planning-step__number"
                    aria-hidden="true"
                  >
                    4
                  </span>
                  <div>
                    <span className="eyebrow">
                      Capacitación · art. 2.2.4.6.11
                    </span>
                    <h4>Plan de Capacitación</h4>
                    <span className="sst-route-planning-step__summary">
                      Programa 1.2.1:{' '}
                      {standardStatusLabel(standardStatus.get('1.2.1'))} ·
                      Inducción 1.2.2:{' '}
                      {standardStatusLabel(standardStatus.get('1.2.2'))}
                    </span>
                  </div>
                  <span className={PLANNING_STATUS_CLASS[trainingStatus]}>
                    {PLANNING_STATUS_LABEL[trainingStatus]}
                  </span>
                </div>
                <div className="sst-route-planning-step__actions">
                  <Link
                    to={standardHref('1.2.1', 'planear')}
                    className="button button--primary button--small"
                  >
                    Abrir programa (1.2.1)
                  </Link>
                  <Link
                    to={standardHref('4.1.1', 'planear')}
                    className="button button--ghost button--small"
                  >
                    Ver GTC 45 (4.1.1)
                  </Link>
                </div>
                <details className="sst-route-planning-step__more">
                  <summary>Ver detalle y alcance legal</summary>
                  <div className="sst-route-planning-step__detail">
                    <p>
                      El programa debe proporcionar conocimiento para identificar
                      los peligros y controlar los riesgos relacionados con el
                      trabajo. Sus temas y poblaciones salen de los peligros y
                      riesgos priorizados de la empresa, no de un listado
                      genérico.
                    </p>
                    <span>
                      <strong>1.2.1 Programa:</strong>{' '}
                      {standardStatusLabel(standardStatus.get('1.2.1'))}
                    </span>
                    <span>
                      <strong>1.2.2 Inducción:</strong>{' '}
                      {standardStatusLabel(standardStatus.get('1.2.2'))}
                    </span>
                    <span>
                      <strong>1.2.3 Curso de 50 horas:</strong>{' '}
                      {standardStatusLabel(standardStatus.get('1.2.3'))}
                    </span>
                    <span>
                      <strong>Base de temas y poblaciones:</strong> peligros y
                      valoración de riesgos de la empresa (GTC 45 · 4.1.1).
                    </span>
                    <ul className="sst-route-planning-step__checklist">
                      <li>
                        Programa documentado para identificar peligros y
                        controlar los riesgos del trabajo.
                      </li>
                      <li>
                        Cubre todos los niveles y poblaciones: dependientes,
                        contratistas, cooperados y trabajadores en misión.
                      </li>
                      <li>
                        Impartido por personal idóneo, con inducción previa al
                        inicio sobre peligros, riesgos y controles del cargo.
                      </li>
                      <li>
                        Revisión mínimo anual con el COPASST o Vigía y la alta
                        dirección, con evidencia de asistencia y evaluación.
                      </li>
                    </ul>
                    <div className="row-actions">
                      <Link
                        to={standardHref('1.2.2', 'planear')}
                        className="button button--ghost button--small"
                      >
                        Abrir inducción (1.2.2)
                      </Link>
                      <Link
                        to={standardHref('1.2.3', 'planear')}
                        className="button button--ghost button--small"
                      >
                        Abrir curso 50 horas (1.2.3)
                      </Link>
                    </div>
                  </div>
                </details>
              </li>
              )}
            </ol>

          </section>
        )}

        {activePhase === 'actuar' && activeStageKey === 'acciones' && (
          <section className="panel panel--module sst-route-stage-panel">
            <div className="sst-route-panel__head">
              <div>
                <span className="eyebrow">Actuar</span>
                <h3>Acciones de mejora e investigación AT/EL</h3>
                <p>
                  Gestiona las acciones abiertas y la investigación de
                  incidentes, accidentes y enfermedades laborales.
                </p>
              </div>
            </div>
            <div className="row-actions">
              {PHASE_MODULES.actuar.map((module) => (
                <Link
                  key={module.to}
                  to={module.to}
                  className="button button--primary button--small"
                >
                  {module.label}
                </Link>
              ))}
            </div>
          </section>
        )}

        {activePhase === 'hacer' && activeStageKey === 'mes' && (
          <SstMonthlyRoundPage year={year} month={month} embedded />
        )}
        {activePhase === 'verificar' && activeStageKey === 'progreso' && (
          <SstRouteProgressView year={year} month={month} embedded />
        )}

        {phaseModules?.[activePhase] &&
          ((activePhase === 'planear' && activeStageKey === 'soporte') ||
            (activePhase === 'hacer' && activeStageKey === 'modulos') ||
            (activePhase === 'verificar' &&
              activeStageKey === 'indicadores')) && (
          <section
            className="panel panel--module sst-route-modules"
            aria-labelledby="sst-route-modules-title"
          >
            <div className="sst-route-panel__head">
              <div>
                <span className="eyebrow">
                  {activePhase === 'planear'
                    ? 'Soporte y configuración'
                    : activePhase === 'hacer'
                      ? 'Hacer'
                      : 'Verificar'}
                </span>
                <h3 id="sst-route-modules-title">
                  {activePhase === 'planear'
                    ? 'Módulos de soporte'
                    : activePhase === 'hacer'
                      ? 'Módulos operativos'
                      : 'Indicadores y AT/EL'}
                </h3>
              </div>
            </div>
            <div className="sst-hub-grid sst-route-modules__grid">
              {phaseModules[activePhase]}
            </div>
          </section>
        )}

        {phaseExtras?.[activePhase] &&
          ((activePhase === 'planear' && activeStageKey === 'soporte') ||
            (activePhase === 'verificar' &&
              activeStageKey === 'auditoria')) && (
          <div
            key={`extras-${activePhase}-${activeStageKey}`}
            className="sst-route-extras"
          >
            {phaseExtras[activePhase]}
          </div>
        )}

        {(activeStageKey === 'requisitos' ||
          (activePhase === 'planear' && activeStageKey === 'soporte')) && (
        <details
          key={`obligaciones-${activePhase}`}
          className="panel panel--module sst-route-fold sst-route-legal"
          open={activeStageKey === 'requisitos'}
        >
          <summary>
            <span className="sst-route-fold__heading">
              <span className="eyebrow">
                Decreto 1072 de 2015 · Capítulo 6
              </span>
              <strong>Obligaciones de {activePhaseDefinition.label}</strong>
              <span className="table-secondary">
                {activeStats.evaluable > 0
                  ? `${activeStats.met}/${activeStats.evaluable} cumplidas · `
                  : ''}
                {activePhaseDefinition.articles}
              </span>
            </span>
            <span
              className={
                activeStats.met === activeStats.evaluable &&
                activeStats.evaluable > 0
                  ? 'badge badge--self-compliant'
                  : 'badge badge--self-pending'
              }
            >
              {activeStats.evaluable > 0
                ? `${activeStats.met}/${activeStats.evaluable}`
                : 'Referencia'}
            </span>
            <span className="sst-route-fold__toggle" aria-hidden="true">
              +
            </span>
          </summary>
          <div className="sst-route-fold__body">
            <p className="table-secondary">
              El estado sale de la autoevaluación de los estándares asociados;
              la ruta no marca cumplimiento por clics ni por gamificación.
            </p>
            <div className="legal-catalog__map-list sst-route-legal__list">
            {activeObligations.map((obligation) => {
              const state = obligationState(
                obligation.standardCodes,
                standardStatus,
              );
              return (
                <article
                  key={obligation.id}
                  className="legal-catalog__map-row"
                >
                  <div>
                    <strong>
                      Artículo {obligation.article} · {obligation.title}
                    </strong>
                    <p>{obligation.requirement}</p>
                    {obligation.standardCodes.length > 0 && (
                      <div className="sst-route-legal__codes">
                        <span className="table-secondary">Estándares:</span>
                        {obligation.standardCodes.map((code) => {
                          const status = standardStatus.get(code);
                          return (
                            <Link
                              key={code}
                              to={standardHref(code, activePhase)}
                              className="sst-route-legal__code"
                              title={
                                status
                                  ? `${code} · ${STATUS_LABELS[status]}`
                                  : `${code} · Sin evaluar`
                              }
                            >
                              {code}
                              {status && (
                                <span className={STATUS_CLASSES[status]}>
                                  {STATUS_LABELS[status]}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="legal-catalog__map-actions">
                    <span className={state.className}>{state.label}</span>
                  </div>
                </article>
              );
            })}
            </div>
          </div>
        </details>
        )}

        {activePhase === 'planear' && activeStageKey === 'soporte' && (
          <details
            key="planear-support"
            className="panel panel--module sst-route-fold sst-route-support"
          >
            <summary>
              <span className="sst-route-fold__heading">
                <span className="eyebrow">Planear · soporte</span>
                <strong>Puesta en marcha y estándares de Planear</strong>
                <span className="table-secondary">
                  Requisitos base de la empresa, diagnóstico y estándares del
                  ciclo Planear
                </span>
              </span>
              <span className="badge badge--none">
                {openStandards} por completar
              </span>
              <span className="sst-route-fold__toggle" aria-hidden="true">
                +
              </span>
            </summary>
            <div className="sst-route-fold__body sst-route-fold__body--flush">
              <SstImplementationRoutePage
                year={year}
                phase="planear"
                embedded
                siteId={site}
              />
            </div>
          </details>
        )}
        </div>
      </div>
    </section>
  );
}
