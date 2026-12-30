import { currentYear } from '../../../lib/year';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import {
  useGetCommitteesQuery,
  useGetSstEconomicActivityQuery,
  useGetSstPolicyStateQuery,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import type { SstLegalPhase } from './sstLegalCatalog';

const CURRENT_YEAR = currentYear;

const CYCLE_ORDER: SstSelfAssessmentCycle[] = [
  'planear',
  'hacer',
  'verificar',
  'actuar',
];

const CYCLE_LABELS: Record<SstSelfAssessmentCycle, string> = {
  planear: 'I. Planear',
  hacer: 'II. Hacer',
  verificar: 'III. Verificar',
  actuar: 'IV. Actuar',
};

const CYCLE_DESCRIPTIONS: Record<SstSelfAssessmentCycle, string> = {
  planear:
    'Recursos, capacitación y gestión integral para establecer el SG-SST.',
  hacer:
    'Gestión de la salud, peligros, riesgos y amenazas para ejecutar los controles.',
  verificar:
    'Indicadores, auditoría y revisión para comprobar el desempeño del SG-SST.',
  actuar:
    'Acciones preventivas, correctivas y plan de mejoramiento para cerrar brechas.',
};

const PLAN_LABELS: Record<string, string> = {
  small_7: 'Plan de 7 estándares',
  medium_21: 'Plan de 21 estándares',
  large_60: 'Plan de 60 estándares',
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

interface RouteStep {
  tone: 'setup' | 'standard' | 'finalize' | 'improve' | 'done';
  title: string;
  description: string;
  actionLabel: string;
  href: string;
  badge?: string;
}

interface PreparationCheck {
  key: string;
  label: string;
  detail: string;
  ready: boolean;
  href: string;
  actionLabel: string;
}

function formatPct(value: number): string {
  return `${Number(value ?? 0).toFixed(1)}%`;
}

function shortDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function isOpenStatus(status: SstSelfAssessmentItemStatus): boolean {
  return status !== 'compliant' && status !== 'not_applicable';
}

function planExplanation(set: string, risk: string, workers: number): string {
  if (set === 'large_60') {
    if (risk === 'IV' || risk === 'V') {
      return `Por tener riesgo ${risk}, aplican los 60 estándares aunque la empresa tenga ${workers} ${
        workers === 1 ? 'trabajador' : 'trabajadores'
      }.`;
    }
    return 'Por tener más de 50 trabajadores, aplican los 60 estándares.';
  }
  if (set === 'medium_21') {
    return `Por tener entre 11 y 50 trabajadores y riesgo ${risk}, aplican 21 estándares.`;
  }
  return `Por tener 10 o menos trabajadores y riesgo ${risk}, aplican 7 estándares.`;
}

function standardHref(
  code: string,
  year: number,
  phase?: SstLegalPhase,
  siteId?: string,
): string {
  const params = new URLSearchParams({
    year: String(year),
    tab: 'registro',
    from: 'ruta',
  });
  if (phase) params.set('fase', phase);
  if (siteId) params.set('site', siteId);
  return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
}

interface SstImplementationRoutePageProps {
  year?: number;
  phase?: SstLegalPhase;
  embedded?: boolean;
  siteId?: string;
}

export function SstImplementationRoutePage({
  year: yearProp,
  phase = 'planear',
  embedded = false,
  siteId,
}: SstImplementationRoutePageProps = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const year = yearProp ?? (Number(searchParams.get('year')) || CURRENT_YEAR);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState('');

  const assessmentQuery = useGetSstSelfAssessmentQuery({ year });
  const activityQuery = useGetSstEconomicActivityQuery();
  const responsibilitiesQuery = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });
  const policyQuery = useGetSstPolicyStateQuery();
  const committeesQuery = useGetCommitteesQuery({ year });

  const isLoading =
    assessmentQuery.isLoading ||
    activityQuery.isLoading ||
    responsibilitiesQuery.isLoading ||
    policyQuery.isLoading ||
    committeesQuery.isLoading;

  const data = assessmentQuery.data;
  const assessment = data?.assessment;
  const summary = data?.summary;
  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const activity = activityQuery.data;
  const activeResponsible =
    responsibilitiesQuery.data?.items.find((item) => item.status === 'active') ??
    null;
  const policy = policyQuery.data?.policy ?? null;
  const committees = committeesQuery.data;

  const openItems = useMemo(
    () =>
      items
        .filter(
          (item) => item.cycle === phase && isOpenStatus(item.status),
        )
        .sort((a, b) => a.sort_order - b.sort_order),
    [items, phase],
  );
  const allOpenItems = useMemo(
    () =>
      items
        .filter((item) => isOpenStatus(item.status))
        .sort((a, b) => a.sort_order - b.sort_order),
    [items],
  );
  const nextItem = openItems[0] ?? null;

  const siteWorkerCount =
    activity?.sites.reduce((sum, site) => sum + site.worker_count, 0) ?? 0;
  const workerCount =
    (assessment?.worker_count ?? 0) > 0
      ? (assessment?.worker_count ?? 0)
      : siteWorkerCount;
  const activityReady = Boolean(activity?.main_activity);
  const sitesReady = (activity?.sites.length ?? 0) > 0;
  const responsibleReady = Boolean(activeResponsible);
  const policyReady = Boolean(policy?.exists && policy.published_at);
  const requiredCommitteeTypes = committees
    ? [
        ...(committees.seats.copasst.required ? ['copasst'] : []),
        ...(committees.seats.convivencia.required ? ['convivencia'] : []),
      ]
    : [];
  const conformedCommitteeTypes = new Set(
    (committees?.items ?? [])
      .filter((item) => item.status === 'conformed')
      .map((item) => item.type),
  );
  const committeesReady =
    Boolean(committees) &&
    requiredCommitteeTypes.every((type) =>
      conformedCommitteeTypes.has(type as 'copasst' | 'convivencia'),
    );

  const checks: PreparationCheck[] = [
    {
      key: 'workers',
      label: 'Trabajadores activos',
      detail:
        workerCount > 0
          ? `${workerCount} ${workerCount === 1 ? 'trabajador activo' : 'trabajadores activos'}`
          : 'Registra al menos un trabajador activo.',
      ready: workerCount > 0,
      href: '/app/colaboradores',
      actionLabel: 'Registrar trabajadores',
    },
    {
      key: 'activity',
      label: 'Actividad económica y riesgo',
      detail: activity?.main_activity
        ? `CIIU ${activity.main_activity.code} · ${activity.main_activity.class_name} · Riesgo ${activity.risk.level}`
        : 'Define la actividad para calcular el conjunto de estándares.',
      ready: activityReady,
      href: '/app/sst/direccion?seccion=actividad-economica',
      actionLabel: 'Configurar actividad',
    },
    {
      key: 'sites',
      label: 'Sedes de la empresa',
      detail:
        (activity?.sites.length ?? 0) > 0
          ? `${activity?.sites.length} sede(s) registrada(s).`
          : 'Registra al menos una sede para operar el SG-SST.',
      ready: sitesReady,
      href: '/app/estructura?seccion=sedes',
      actionLabel: 'Registrar sedes',
    },
    {
      key: 'responsible',
      label: 'Responsable del SG-SST',
      detail: activeResponsible
        ? activeResponsible.full_name ??
          activeResponsible.employee_name ??
          'Responsable designado'
        : 'Designa al responsable con licencia y curso vigentes.',
      ready: responsibleReady,
      href: standardHref('1.1.1', year, phase, siteId),
      actionLabel: 'Designar responsable',
    },
    {
      key: 'policy',
      label: 'Política SST publicada',
      detail: policyQuery.isError
        ? 'No se pudo cargar la política. Revisa el módulo de política SST.'
        : policyReady
          ? `Versión ${policy?.version ?? 'actual'} publicada.`
          : 'Publica la política para habilitar los acuses de los trabajadores.',
      ready: policyReady,
      href: '/app/sst/direccion?seccion=politica',
      actionLabel: 'Publicar política',
    },
    {
      key: 'committees',
      label: 'Comités conformados',
      detail: !committees
        ? 'No se pudo cargar la preparación de comités.'
        : requiredCommitteeTypes.length > 0
          ? `${requiredCommitteeTypes.filter((type) =>
              conformedCommitteeTypes.has(type as 'copasst' | 'convivencia'),
            ).length}/${requiredCommitteeTypes.length} comité(s) requerido(s) conformado(s).`
          : 'La empresa no tiene comités requeridos para su tamaño.',
      ready: committeesReady,
      href: '/app/comites',
      actionLabel: 'Conformar comités',
    },
  ];

  const completedChecks = checks.filter((check) => check.ready).length;
  const phaseLink = (nextPhase: SstLegalPhase) => {
    const params = new URLSearchParams(searchParams);
    params.set('fase', nextPhase);
    params.delete('etapa');
    params.delete('vista');
    if (siteId) params.set('site', siteId);
    return `/app/sst?seccion=ciclo&${params.toString()}`;
  };

  let nextStep: RouteStep;
  if (workerCount === 0) {
    nextStep = {
      tone: 'setup',
      title: 'Registra a tus trabajadores',
      description:
        'El número de trabajadores activos define si aplican 7, 21 o 60 estándares y el alcance del SG-SST.',
      actionLabel: 'Abrir colaboradores',
      href: '/app/colaboradores',
      badge: 'Paso previo',
    };
  } else if (!activityReady) {
    nextStep = {
      tone: 'setup',
      title: 'Configura la actividad económica',
      description:
        'La actividad económica y el riesgo determinan el conjunto de estándares que debe cumplir la empresa.',
      actionLabel: 'Configurar actividad',
      href: '/app/sst/direccion?seccion=actividad-economica',
      badge: 'Paso previo',
    };
  } else if (!sitesReady) {
    nextStep = {
      tone: 'setup',
      title: 'Registra al menos una sede',
      description:
        'El SG-SST se opera por sede. Registra dónde trabajan las personas y qué actividad realiza cada sede.',
      actionLabel: 'Registrar sedes',
      href: '/app/estructura?seccion=sedes',
      badge: 'Paso previo',
    };
  } else if (!responsibleReady) {
    nextStep = {
      tone: 'standard',
      title: 'Designa al responsable del SG-SST',
      description:
        'El responsable es la base del sistema. Debe tener licencia y curso vigentes, y quedar registrado en el estándar 1.1.1.',
      actionLabel: 'Abrir 1.1.1',
      href: standardHref('1.1.1', year, phase, siteId),
      badge: 'Estándar 1.1.1',
    };
  } else if (openItems.length > 0 && assessment?.status === 'finalized') {
    nextStep = {
      tone: 'improve',
      title: 'Cierra las brechas con un plan de mejora',
      description: `La autoevaluación está finalizada, pero quedan ${allOpenItems.length} estándar(es) en parcial o no cumple. Regístralos en el plan de mejoramiento.`,
      actionLabel: 'Abrir plan de mejora',
      href: '/app/sst/mejora',
      badge: 'Mejora',
    };
  } else if (openItems.length > 0 && nextItem) {
    nextStep = {
      tone: 'standard',
      title: `Completa ${nextItem.code} · ${nextItem.title}`,
      description:
        nextItem.verification_criteria ??
        nextItem.description ??
        'Abre el estándar, revisa la guía y registra la evidencia.',
      actionLabel: 'Abrir estándar',
      href: standardHref(nextItem.code, year, phase, siteId),
      badge: STATUS_LABELS[nextItem.status],
    };
  } else if (
    assessment &&
    assessment.status !== 'finalized' &&
    allOpenItems.length === 0
  ) {
    nextStep = {
      tone: 'finalize',
      title: 'Finaliza la autoevaluación',
      description:
        'Todos los estándares aplicables están evaluados. En el Mapa PHVA abre “Autoevaluación 0312 y reportes” y pulsa Finalizar para cerrar el año.',
      actionLabel: 'Ir a finalizar',
      href: `/app/sst?seccion=mapa&year=${year}`,
      badge: 'Cierre del año',
    };
  } else if (assessment && assessment.status !== 'finalized') {
    nextStep = {
      tone: 'setup',
      title: 'Planear está al día',
      description:
        'Los estándares de Planear ya están evaluados. Continúa con Hacer para aplicar los controles y cerrar las obligaciones del mes.',
      actionLabel: 'Ir a Hacer',
      href: phaseLink('hacer'),
      badge: 'Siguiente fase',
    };
  } else if (allOpenItems.length > 0) {
    nextStep = {
      tone: 'improve',
      title: 'Gestiona las brechas en el plan de mejora',
      description: `Quedan ${allOpenItems.length} estándar(es) en parcial o no cumple. Regístralos en el plan de mejoramiento y verifica la eficacia de las acciones.`,
      actionLabel: 'Abrir plan de mejora',
      href: '/app/sst/mejora',
      badge: 'Mejora',
    };
  } else {
    nextStep = {
      tone: 'done',
      title: 'SG-SST completo',
      description:
        'Todos los estándares aplicables están en Cumple o No aplica y la autoevaluación está finalizada. Mantén las evidencias actualizadas.',
      actionLabel: 'Ver ciclo anual',
      href: `/app/sst?seccion=ciclo&year=${year}`,
      badge: 'Completo',
    };
  }

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (item.cycle !== phase) return false;
        if (!showAll && !isOpenStatus(item.status)) return false;
        if (!term) return true;
        return `${item.code} ${item.title} ${item.group_name}`
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [items, phase, search, showAll]);

  const cycles = useMemo(
    () =>
      CYCLE_ORDER.map((cycle) => ({
        cycle,
        label: CYCLE_LABELS[cycle],
        description: CYCLE_DESCRIPTIONS[cycle],
        items: visibleItems.filter((item) => item.cycle === cycle),
      })).filter((cycle) => cycle.items.length > 0),
    [visibleItems],
  );

  const yearOptions = useMemo(() => {
    const values = new Set<number>([year]);
    for (let offset = 0; offset < 6; offset += 1) {
      values.add(CURRENT_YEAR - offset);
    }
    return [...values]
      .filter((value) => value >= 2020 && value <= 2100)
      .sort((a, b) => b - a);
  }, [year]);

  if (isLoading) {
    return (
      <section className="panel panel--module sst-route">
        <div className="panel-header">
          <div>
            <span className="module-chip">Ruta SST · Planear</span>
            <h2>Puesta en marcha del SG-SST</h2>
            <p>Cargando diagnóstico, estándares y preparación de la empresa…</p>
          </div>
        </div>
        <div className="table-loading">Cargando la fase Planear…</div>
      </section>
    );
  }

  if (
    assessmentQuery.isError ||
    activityQuery.isError ||
    responsibilitiesQuery.isError ||
    !data ||
    !assessment
  ) {
    return (
      <section className="panel panel--module sst-route">
        <div className="panel-header">
          <div>
            <span className="module-chip">Ruta SST · Planear</span>
            <h2>Puesta en marcha del SG-SST</h2>
          </div>
        </div>
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="No se pudo cargar la ruta">
            Revisa la autoevaluación, la actividad económica y el responsable
            del SG-SST. La ruta necesita esos datos para calcular los estándares
            aplicables y el siguiente paso.
          </Alert>
        </div>
      </section>
    );
  }

  const planLabel =
    PLAN_LABELS[assessment.standard_set] ?? assessment.standard_set;
  const total = summary?.total ?? items.length;
  const openCount = allOpenItems.length;
  const phaseOpenCount = openItems.length;
  const phaseCompliant = items.filter(
    (item) => item.cycle === phase && item.status === 'compliant',
  ).length;
  const finalized = assessment.status === 'finalized';
  const nextStepStandardCode =
    nextStep.href.match(/[?&]estandar=(\d+\.\d+\.\d+)/)?.[1] ?? null;
  const checkHrefs = new Set(checks.map((check) => check.href));
  const standardTarget = (code: string) =>
    standardHref(code, year, phase, siteId);
  const linkCoveredAbove = (code: string) =>
    code === nextStepStandardCode || checkHrefs.has(standardTarget(code));

  return (
    <section className="panel panel--module sst-route">
      <div className="panel-header">
        <div>
          <span className="module-chip">Ruta SST · Planear</span>
          <h2>Puesta en marcha del SG-SST</h2>
          <p>
            Fase Planear del Decreto 1072 de 2015 (arts. 2.2.4.6.1 a
            2.2.4.6.18): prepara la base de la empresa, completa los estándares
            que realmente aplican y deja listo el plan para ejecutar.
          </p>
        </div>
        {!embedded && (
          <div className="row-actions">
            <select
              className="input input--compact"
              value={year}
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                next.set('year', event.target.value);
                setSearchParams(next, { replace: true });
              }}
              aria-label="Año de la Ruta SST"
            >
              {yearOptions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <Link
              to={`/app/sst?seccion=mapa&year=${year}`}
              className="button button--ghost button--small"
            >
              Mapa PHVA
            </Link>
            <Link
              to={`/app/sst?seccion=ciclo&year=${year}`}
              className="button button--ghost button--small"
            >
              Ciclo anual
            </Link>
          </div>
        )}
      </div>

      <div className="sst-route-hero">
        <article className="sst-route-hero__main">
          <div className="sst-route-hero__head">
            <div>
              <span className="eyebrow">Diagnóstico de arranque</span>
              <h3>Tu punto de partida</h3>
            </div>
            <span
              className={
                finalized
                  ? 'badge badge--self-finalized'
                  : 'badge badge--self-pending'
              }
            >
              {finalized ? 'Autoevaluación finalizada' : 'Autoevaluación en borrador'}
            </span>
          </div>
          <div className="sst-route-score">
            <strong>{formatPct(assessment.compliance_pct)}</strong>
            <span>de cumplimiento</span>
          </div>
          <div className="progress-track sst-route-progress">
            <span
              className="progress-fill"
              style={{
                width: `${Math.min(100, Number(assessment.compliance_pct ?? 0))}%`,
              }}
            />
          </div>
          <div className="row-actions">
            <span className="badge badge--sst">{planLabel}</span>
            <span className="badge badge--none">
              Riesgo {assessment.risk_level}
            </span>
            <span className="badge badge--none">
              {workerCount}{' '}
              {workerCount === 1 ? 'trabajador' : 'trabajadores'}
            </span>
            <span className="badge badge--none">
              {total} estándares aplicables
            </span>
          </div>
          <p className="sst-route-explanation">
            {planExplanation(
              assessment.standard_set,
              assessment.risk_level,
              assessment.worker_count,
            )}{' '}
            El porcentaje se calcula solo sobre esos estándares.
          </p>
          <div className="sst-route-counts">
            <div>
              <strong>{summary?.evaluated ?? 0}</strong>
              <span>Evaluados</span>
            </div>
            <div>
              <strong>{openCount}</strong>
              <span>Por completar</span>
            </div>
            <div>
              <strong>{summary?.auto ?? 0}</strong>
              <span>Automáticos</span>
            </div>
            <div>
              <strong>{summary?.compliant ?? 0}</strong>
              <span>Cumplen</span>
            </div>
          </div>
        </article>

        <article className={`sst-route-next sst-route-next--${nextStep.tone}`}>
          <span className="eyebrow">Siguiente paso</span>
          {nextStep.badge && (
            <span className="badge badge--none">{nextStep.badge}</span>
          )}
          <h3>{nextStep.title}</h3>
          <p>{nextStep.description}</p>
          <Link className="button button--primary" to={nextStep.href}>
            {nextStep.actionLabel} →
          </Link>
        </article>
      </div>

      <section className="sst-route-panel">
        <div className="sst-route-panel__head">
          <div>
            <h3>Organización y preparación de la empresa</h3>
            <p>
              Requisitos de Planear: estos datos definen el conjunto de
              estándares y habilitan los módulos que alimentan la
              autoevaluación.
            </p>
          </div>
          <span className="badge badge--none">
            {completedChecks}/{checks.length} listos
          </span>
        </div>
        <div className="sst-route-checks">
          {checks.map((check) => (
            <article
              key={check.key}
              className={`sst-route-check${
                check.ready ? ' sst-route-check--done' : ''
              }`}
            >
              <div className="sst-route-check__body">
                <span className="sst-route-check__icon" aria-hidden="true">
                  {check.ready ? '✓' : '!'}
                </span>
                <div>
                  <strong>{check.label}</strong>
                  <span>{check.detail}</span>
                </div>
              </div>
              {check.href === nextStep.href ? (
                <span className="badge badge--none">Siguiente paso</span>
              ) : embedded && check.key === 'committees' ? (
                <span className="table-secondary">En la tarjeta Comités</span>
              ) : (
                <Link
                  to={check.href}
                  className="button button--ghost button--small"
                >
                  {check.ready ? 'Revisar' : check.actionLabel}
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="sst-route-panel">
        <div className="sst-route-panel__head">
          <div>
            <h3>Estándares de Planear aplicables</h3>
            <p>
              Abre cada estándar, revisa la guía y registra la evidencia. Los
              estándares automáticos se actualizan con los módulos; los manuales
              requieren guardado.
            </p>
          </div>
          <div className="row-actions">
            <input
              className="input input--compact"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar estándar"
              aria-label="Buscar estándar en la ruta"
            />
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowAll((current) => !current)}
            >
              {showAll ? 'Ver solo por completar' : 'Ver todos'}
            </button>
          </div>
        </div>

        <div className="sst-route-plan-summary">
          <span>
            {visibleItems.length}{' '}
            {visibleItems.length === 1 ? 'estándar' : 'estándares'} en la vista
          </span>
          <span>
            {phaseOpenCount} por completar · {phaseCompliant} cumplen
          </span>
        </div>

        {cycles.length === 0 && (
          <div className="empty-state empty-state--compact">
            <h3>No hay estándares con esos filtros</h3>
            <p>
              Cambia la búsqueda o pulsa “Ver todos” para revisar el plan
              completo.
            </p>
          </div>
        )}

        {cycles.map((cycle) => {
          const cycleItems = items.filter((item) => item.cycle === cycle.cycle);
          const cycleOpen = cycleItems.filter((item) =>
            isOpenStatus(item.status),
          ).length;
          return (
            <section key={cycle.cycle} className="sst-route-cycle">
              <div className="sst-route-cycle__head">
                <div>
                  <span className="eyebrow">Ciclo PHVA</span>
                  <h4>{cycle.label}</h4>
                  <p>{cycle.description}</p>
                </div>
                <span
                  className={
                    cycleOpen === 0
                      ? 'badge badge--self-compliant'
                      : 'badge badge--self-pending'
                  }
                >
                  {cycleOpen === 0
                    ? 'Completo'
                    : `${cycleOpen} por completar`}
                </span>
              </div>
              <div className="sst-route-list">
                {cycle.items.map((item) => (
                  <article
                    key={item.id}
                    className={`sst-route-item${
                      nextItem?.id === item.id ? ' sst-route-item--next' : ''
                    }`}
                  >
                    <div className="sst-route-item__code">{item.code}</div>
                    <div className="sst-route-item__body">
                      <div className="sst-route-item__title">
                        <strong>{item.title}</strong>
                        {nextItem?.id === item.id && (
                          <span className="badge badge--sst">Siguiente</span>
                        )}
                        <span className={STATUS_CLASSES[item.status]}>
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <span className="sst-route-item__meta">
                        {item.group_name} · Peso {item.weight} ·{' '}
                        {item.source === 'auto' ? 'Automático' : 'Manual'}
                      </span>
                      <span className="sst-route-item__meta">
                        {item.responsible ?? 'Sin responsable'} ·{' '}
                        {item.due_date
                          ? `Compromiso ${shortDate(item.due_date)}`
                          : 'Sin fecha compromiso'}
                      </span>
                    </div>
                    {linkCoveredAbove(item.code) ? (
                      <span className="table-secondary">Enlace arriba</span>
                    ) : (
                      <Link
                        className="button button--ghost button--small"
                        to={standardTarget(item.code)}
                      >
                        Abrir estándar
                      </Link>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </section>

      {finalized && openCount > 0 && (
        <Alert tone="warning" title="Autoevaluación finalizada con brechas">
          Quedan {openCount} estándar(es) en parcial o no cumple. La
          autoevaluación ya está cerrada; gestiona las brechas en el plan de
          mejora y conserva las evidencias.
        </Alert>
      )}
      {finalized && openCount === 0 && (
        <Alert tone="success" title="SG-SST completo">
          Todos los estándares aplicables están en Cumple o No aplica. Mantén
          actualizadas las evidencias y revisa el sistema cada año.
        </Alert>
      )}
      {!finalized && openCount === 0 && (
        <Alert tone="success" title="Estándares completos">
          Ya no hay estándares pendientes. Finaliza la autoevaluación en el Mapa
          PHVA para cerrar el año y generar el resultado.
        </Alert>
      )}
      {!finalized && phaseOpenCount === 0 && openCount > 0 && (
        <Alert tone="success" title="Planear al día">
          Los estándares de Planear ya están evaluados. Continúa con Hacer para
          aplicar los controles y cerrar las obligaciones del mes.
        </Alert>
      )}
      {!finalized && phaseOpenCount > 0 && (
        <div className="sst-route-note">
          <strong>Cómo se completa.</strong> Abre el estándar, revisa la guía,
          diligencia el componente y guarda. Si el estándar es automático, se
          actualiza cuando registras la información en su módulo. Al terminar,
          vuelve a esta ruta para continuar con el siguiente.
        </div>
      )}
    </section>
  );
}
