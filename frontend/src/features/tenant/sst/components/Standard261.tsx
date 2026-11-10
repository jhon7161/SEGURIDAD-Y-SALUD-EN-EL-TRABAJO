import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetCommitteesQuery,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('2.6.1');

const RATING_LABELS: Record<string, string> = {
  critico: 'Crítico',
  moderadamente_aceptable: 'Moderadamente aceptable',
  aceptable: 'Aceptable',
};

export function Standard261(props: StandardComponentProps) {
  const { data: assessment } = useGetSstSelfAssessmentQuery({
    year: props.workspace.year,
  });
  const { data: committees, isLoading: loadingCommittees } =
    useGetCommitteesQuery({ year: props.workspace.year });
  const { data: responsible, isLoading: loadingResponsible } =
    useGetSstResponsibilitiesQuery({
      audience: 'sst_responsible',
    });

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!assessment || loadingCommittees || loadingResponsible) return [];
    const summary = assessment.summary;
    const current = assessment.assessment;
    const committeeCount = (committees?.items ?? []).filter(
      (committee) => committee.status === 'conformed',
    ).length;
    const activeResponsible = responsible?.items.find(
      (item) => item.status === 'active',
    );
    const responsibleName =
      activeResponsible?.employee_name ??
      activeResponsible?.user_name ??
      activeResponsible?.position_name ??
      'Responsable SST';
    const cycleText = assessment.cycles
      .map(
        (cycle) =>
          `${cycle.label}: ${cycle.compliance_pct.toFixed(1)}% (${cycle.compliant} cumplen, ${cycle.pending} pendientes)`,
      )
      .join('; ');
    const results = [
      `Cumplimiento del plan: ${current.compliance_pct.toFixed(1)}% · ${
        RATING_LABELS[current.rating ?? ''] ?? current.rating ?? 'Sin calificación'
      }.`,
      `${summary.compliant} de ${summary.total} estándares cumplen; ${summary.partial} parciales, ${summary.non_compliant} no cumplen y ${summary.pending} pendientes.`,
      cycleText,
      `${committeeCount} comité(s) conformado(s) y ${summary.auto} estándar(es) con evidencia automática.`,
    ]
      .filter(Boolean)
      .join('\n');
    const decisions =
      summary.pending > 0 || summary.partial > 0
        ? `Aprobar el plan de mejoramiento, asignar responsables y recursos para ${summary.pending} estándar(es) pendiente(s) y ${summary.partial} parcial(es). Hacer seguimiento mensual en el COPASST.`
        : 'Mantener los controles, las evidencias y el seguimiento mensual de los indicadores.';

    return [
      {
        id: newMatrixRowId(),
        source_ref: `assessment:${current.year}`,
        cells: {
          report_date: new Date().toISOString().slice(0, 10),
          audience: 'Alta dirección, COPASST, Comité de Convivencia y trabajadores',
          results,
          decisions,
          responsible: responsibleName,
          evidence:
            'Informe generado automáticamente desde el mapa PHVA y los indicadores del SG-SST',
        },
      },
    ];
  }, [
    assessment,
    committees?.items,
    loadingCommittees,
    loadingResponsible,
    responsible?.items,
  ]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Informe de rendición de cuentas">
        El sistema prepara el informe con el cumplimiento del PHVA, los
        indicadores y los comités conformados. Revisa el contenido, ajusta las
        decisiones y guarda la fila para dejar la evidencia.{' '}
        <Link to="/app/sst/cumplimiento/mapa">Abrir mapa PHVA</Link>.
      </Alert>
      <p className="table-secondary">
        {assessment?.summary.total ?? 0} estándares evaluados ·{' '}
        {committees?.items.length ?? 0} comité(s) en el año.
      </p>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="el mapa PHVA y los comités"
    />
  );
}
