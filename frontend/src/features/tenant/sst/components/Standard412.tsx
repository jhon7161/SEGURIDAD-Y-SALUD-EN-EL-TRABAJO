import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetCommitteesQuery,
  useGetRiskMatrixQuery,
  useGetSstResponsibilitiesQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('4.1.2');

const FACTOR_LABELS: Record<string, string> = {
  biologico: 'Biológico',
  fisico: 'Físico',
  quimico: 'Químico',
  psicosocial: 'Psicosocial',
  biomecanico: 'Biomecánico',
  seguridad: 'Seguridad',
  fenomenos_naturales: 'Fenómenos naturales',
};

const LEVEL_LABELS: Record<string, string> = {
  aceptable: 'Aceptable',
  tolerable: 'Tolerable',
  moderado: 'Moderado',
  importante: 'Importante',
  intolerable: 'Intolerable',
};

export function Standard412(props: StandardComponentProps) {
  const { data: riskMatrix } = useGetRiskMatrixQuery();
  const { data: committees, isLoading: loadingCommittees } =
    useGetCommitteesQuery({ year: props.workspace.year });
  const { data: responsible, isLoading: loadingResponsible } =
    useGetSstResponsibilitiesQuery({
      audience: 'sst_responsible',
    });

  const participants = useMemo(() => {
    const names = new Set<string>();
    for (const committee of committees?.items ?? []) {
      for (const member of committee.members) names.add(member.employee_name);
    }
    for (const item of responsible?.items ?? []) {
      if (item.status !== 'active') continue;
      names.add(item.employee_name ?? item.user_name ?? item.position_name ?? '');
    }
    names.delete('');
    return [...names];
  }, [committees?.items, responsible?.items]);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!riskMatrix || loadingCommittees || loadingResponsible) return [];
    const assessments = riskMatrix.assessments ?? [];
    return assessments.map((assessment) => ({
      id: newMatrixRowId(),
      source_ref: `risk:${assessment.id}`,
      cells: {
        area: assessment.area_name ?? '',
        process: assessment.process ?? '',
        task: assessment.task,
        hazard: assessment.hazard_name,
        factor: FACTOR_LABELS[assessment.factor] ?? assessment.factor,
        risk_level:
          LEVEL_LABELS[assessment.risk_level] ?? assessment.risk_level,
        existing_controls: assessment.existing_controls ?? '',
        participants: participants.join(', '),
        evaluation_date: assessment.evaluation_date,
        review_date: assessment.review_date ?? '',
        evidence: `Matriz GTC 45 · ${assessment.control_count} control(es) registrado(s)`,
      },
    }));
  }, [loadingCommittees, loadingResponsible, participants, riskMatrix?.assessments]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Matriz alimentada por la aplicación">
        Los peligros se toman de la matriz GTC 45 y la participación de los
        integrantes de los comités y del responsable SST. Solo revisa, ajusta y
        guarda; no necesitas crear la matriz desde cero.{' '}
        <Link to="/app/sst/riesgos">Abrir matriz GTC 45</Link>.
      </Alert>
      <p className="table-secondary">
        {riskMatrix?.assessments.length ?? 0} peligro(s) valorado(s) ·{' '}
        {participants.length} participante(s) detectado(s) en comités y
        responsable SST.
      </p>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="la matriz GTC 45 y los comités"
    />
  );
}
