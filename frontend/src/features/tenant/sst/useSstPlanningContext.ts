import { useCallback, useMemo } from 'react';
import {
  useGetSstPolicyStateQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstStandardWorkspaceQuery,
} from '../../api/tenantApi';
import { annualPlanStats, loadAnnualPlan } from './annualPlan';
import {
  assessmentGaps,
  legalObjectiveCoverage,
  objectivesFromWorkspace,
  planningHref,
  type PlanningCode,
  type PlanningStep,
  type PlanningWarning,
} from './planning';

function formatPct(value: number | null | undefined): string {
  return `${Number(value ?? 0).toFixed(1)}%`;
}

export function useSstPlanningContext(
  year: number,
  options: { from?: string; section?: string } = {},
) {
  const { from, section } = options;
  const linkFor = useCallback(
    (code: PlanningCode | string) =>
      planningHref(code, year, { from, section }),
    [from, section, year],
  );
  const policyState = useGetSstPolicyStateQuery();
  const objectivesWorkspace = useGetSstStandardWorkspaceQuery({
    code: '2.2.1',
    year,
  });
  const planWorkspace = useGetSstStandardWorkspaceQuery({
    code: '2.4.1',
    year,
  });
  const assessment = useGetSstSelfAssessmentQuery({ year });

  const policy = policyState.data?.policy ?? null;
  const policySummary = policyState.data?.summary ?? null;
  const objectives = useMemo(
    () => objectivesFromWorkspace(objectivesWorkspace.data),
    [objectivesWorkspace.data],
  );
  const coverage = useMemo(
    () => legalObjectiveCoverage(objectives),
    [objectives],
  );
  const plan = useMemo(
    () =>
      loadAnnualPlan(planWorkspace.data?.record?.payload ?? {}, year),
    [planWorkspace.data?.record?.payload, year],
  );
  const stats = useMemo(() => annualPlanStats(plan.activities), [plan.activities]);
  const gaps = useMemo(
    () => assessmentGaps(assessment.data),
    [assessment.data],
  );
  const assessmentSummary = assessment.data?.summary;
  const assessmentTotal = assessmentSummary?.total ?? 0;
  const evaluated = assessmentSummary?.evaluated ?? 0;
  const evaluationComplete =
    assessment.data?.assessment.status === 'finalized' ||
    (assessmentTotal > 0 && evaluated >= assessmentTotal);

  const steps = useMemo<PlanningStep[]>(() => {
    const policyStatus = policy?.published_at
      ? 'complete'
      : policy?.exists
        ? 'warning'
        : 'pending';
    const objectivesStatus =
      objectives.length === 0
        ? 'pending'
        : coverage.complete
          ? 'complete'
          : 'warning';
    const evaluationStatus =
      evaluated === 0
        ? 'pending'
        : evaluationComplete
          ? 'complete'
          : 'in_progress';
    const planRecordComplete =
      planWorkspace.data?.record?.status === 'complete' ||
      planWorkspace.data?.record?.status === 'verified';
    const planAligned =
      stats.linkedToObjective > 0 && Boolean(plan.meta.approved_by.trim());
    const planStatus =
      plan.activities.length === 0
        ? 'pending'
        : planRecordComplete
          ? planAligned
            ? 'complete'
            : 'warning'
          : 'in_progress';
    return [
      {
        code: '2.1.1',
        label: 'Política',
        summary: policy?.published_at
          ? `Versión ${policy.version ?? 'vigente'} · ${policySummary?.acknowledged ?? 0}/${policySummary?.eligible ?? 0} acuses`
          : policy?.exists
            ? 'Borrador guardado, sin publicar'
            : 'Sin crear',
        status: policyStatus,
        to: linkFor('2.1.1'),
      },
      {
        code: '2.2.1',
        label: 'Objetivos',
        summary: `${objectives.length} definido(s) · ${coverage.present}/${coverage.total} mínimos legales`,
        status: objectivesStatus,
        to: linkFor('2.2.1'),
      },
      {
        code: '2.3.1',
        label: 'Evaluación inicial',
        summary:
          assessmentTotal > 0
            ? `${evaluated}/${assessmentTotal} evaluados · ${formatPct(assessmentSummary?.compliance_pct)} · ${gaps.length} brechas`
            : 'Sin evaluar',
        status: evaluationStatus,
        to: linkFor('2.3.1'),
      },
      {
        code: '2.4.1',
        label: 'Plan Anual',
        summary: `${plan.activities.length} actividad(es) · ${stats.completed} cumplida(s) · ${stats.linkedToObjective} vinculada(s) a objetivos`,
        status: planStatus,
        to: linkFor('2.4.1'),
      },
    ];
  }, [
    assessmentSummary?.compliance_pct,
    assessmentTotal,
    coverage.complete,
    coverage.present,
    coverage.total,
    evaluated,
    evaluationComplete,
    gaps.length,
    objectives.length,
    plan.activities.length,
    planWorkspace.data?.record?.status,
    policy?.exists,
    policy?.published_at,
    policy?.version,
    policySummary?.acknowledged,
    policySummary?.eligible,
    stats.completed,
    stats.linkedToObjective,
    linkFor,
  ]);

  const warning = useMemo<PlanningWarning | null>(() => {
    if (!policy?.exists) {
      return {
        text: 'Define la política del SG-SST. Es el marco para establecer los objetivos y el plan anual.',
        to: linkFor('2.1.1'),
        action: 'Crear política',
      };
    }
    if (!policy.published_at) {
      return {
        text: 'La política está guardada como borrador. Publícala para que sea el marco vigente de los objetivos y del plan.',
        to: linkFor('2.1.1'),
        action: 'Publicar política',
      };
    }
    if (objectives.length === 0) {
      return {
        text: 'La política está publicada, pero aún no tiene objetivos. El artículo 2.2.4.6.7 exige incluirlos.',
        to: linkFor('2.2.1'),
        action: 'Definir objetivos',
      };
    }
    if (!coverage.complete) {
      return {
        text: `Faltan objetivos mínimos o datos por completar (${coverage.present}/${coverage.total} mínimos; ${coverage.completeObjectives} completos).`,
        to: linkFor('2.2.1'),
        action: 'Completar objetivos',
      };
    }
    if (evaluated === 0) {
      return {
        text: 'Completa la evaluación inicial. Es la línea base para priorizar el plan anual.',
        to: linkFor('2.3.1'),
        action: 'Evaluar',
      };
    }
    if (gaps.length > 0 && stats.fromEvaluation === 0) {
      return {
        text: `La evaluación identificó ${gaps.length} brecha(s) y el plan aún no tiene actividades originadas en ella.`,
        to: linkFor('2.3.1'),
        action: 'Convertir brechas en plan',
      };
    }
    if (gaps.length > stats.coveredGaps) {
      return {
        text: `Hay ${gaps.length - stats.coveredGaps} brecha(s) de la evaluación sin actividad en el plan anual.`,
        to: linkFor('2.3.1'),
        action: 'Revisar brechas',
      };
    }
    if (plan.activities.length > 0 && stats.linkedToObjective === 0) {
      return {
        text: 'El plan tiene actividades, pero ninguna está vinculada a los objetivos del estándar 2.2.1.',
        to: linkFor('2.4.1'),
        action: 'Vincular objetivos',
      };
    }
    if (
      plan.activities.length > 0 &&
      (planWorkspace.data?.record?.status === 'complete' ||
        planWorkspace.data?.record?.status === 'verified') &&
      !plan.meta.approved_by.trim()
    ) {
      return {
        text: 'El plan está marcado como completo, pero falta registrar quién lo aprueba como empleador.',
        to: linkFor('2.4.1'),
        action: 'Registrar aprobación',
      };
    }
    return null;
  }, [
    coverage.complete,
    coverage.completeObjectives,
    coverage.present,
    coverage.total,
    evaluated,
    gaps.length,
    objectives.length,
    plan.activities.length,
    plan.meta.approved_by,
    planWorkspace.data?.record?.status,
    policy,
    stats.coveredGaps,
    stats.fromEvaluation,
    stats.linkedToObjective,
    linkFor,
  ]);

  return {
    policy,
    policySummary,
    objectives,
    coverage,
    plan,
    planWorkspace: planWorkspace.data ?? null,
    stats,
    gaps,
    assessment: assessment.data ?? null,
    steps,
    warning,
    isLoading:
      policyState.isLoading ||
      objectivesWorkspace.isLoading ||
      planWorkspace.isLoading ||
      assessment.isLoading,
  };
}
