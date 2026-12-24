import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import {
  useGetRiskMatrixQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('4.1.1');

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

const LEVEL_ORDER = [
  'intolerable',
  'importante',
  'moderado',
  'tolerable',
  'aceptable',
] as const;

export function Standard411(props: StandardComponentProps) {
  const { data: riskMatrix, isLoading, isError } = useGetRiskMatrixQuery();

  const assessments = useMemo(
    () => riskMatrix?.assessments ?? [],
    [riskMatrix?.assessments],
  );
  const totalControls = assessments.reduce(
    (total, assessment) => total + assessment.control_count,
    0,
  );
  const exposedWorkers = assessments.reduce(
    (total, assessment) => total + (assessment.workers_exposed ?? 0),
    0,
  );
  const highRisk = assessments.filter((assessment) =>
    ['importante', 'intolerable'].includes(assessment.risk_level),
  );
  const factors = riskMatrix?.summary.by_factor ?? [];
  const levelCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const level of LEVEL_ORDER) map.set(level, 0);
    for (const item of riskMatrix?.summary.by_level ?? []) {
      map.set(item.level, item.count);
    }
    return map;
  }, [riskMatrix?.summary.by_level]);

  const lastEvaluation = useMemo(() => {
    const dates = assessments
      .map((assessment) => assessment.evaluation_date)
      .filter(Boolean)
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : null;
  }, [assessments]);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!riskMatrix) return [];
    const levelDetail = LEVEL_ORDER.map(
      (level) => `${LEVEL_LABELS[level]}: ${levelCounts.get(level) ?? 0}`,
    ).join(' · ');
    return [
      {
        id: newMatrixRowId(),
        source_ref: 'gtc45:identify',
        cells: {
          step: '1. Identificar peligros',
          description: `Identificación por proceso, área y cargo. ${assessments.length} peligro(s) evaluado(s) en la matriz GTC 45.`,
          responsible: 'Responsable SST',
          evidence: 'Matriz GTC 45 · identificación de peligros',
        },
      },
      {
        id: newMatrixRowId(),
        source_ref: 'gtc45:assess',
        cells: {
          step: '2. Valorar riesgos',
          description: `Valoración de probabilidad y consecuencia según GTC 45. ${levelDetail}. ${highRisk.length} riesgo(s) importante(s) o intolerable(s).`,
          responsible: 'Responsable SST',
          evidence: `Matriz GTC 45 valorada · última evaluación ${formatDateOnly(lastEvaluation)}`,
        },
      },
      {
        id: newMatrixRowId(),
        source_ref: 'gtc45:control',
        cells: {
          step: '3. Definir controles',
          description: `Controles en la jerarquía de eliminación, sustitución, ingeniería, administrativos y EPP. ${totalControls} control(es) registrado(s) y ${exposedWorkers} exposición(es) de trabajadores documentada(s).`,
          responsible: 'Gerencia y Responsable SST',
          evidence: 'Plan de acción GTC 45 · controles y responsables',
        },
      },
      {
        id: newMatrixRowId(),
        source_ref: 'gtc45:review',
        cells: {
          step: '4. Revisar y actualizar',
          description:
            'Revisión anual y actualización ante AT mortal, evento catastrófico o cambios en procesos, instalaciones, maquinaria o equipos. Priorizar cancerígenos, informar al COPASST e identificar trabajadores de alto riesgo.',
          responsible: 'COPASST y Responsable SST',
          evidence: 'Acta de revisión de la metodología y de la matriz GTC 45',
        },
      },
    ];
  }, [
    assessments.length,
    highRisk.length,
    lastEvaluation,
    levelCounts,
    riskMatrix,
    totalControls,
    exposedWorkers,
  ]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel gtc45-panel">
      <Alert tone="info" title="Metodología alimentada por la matriz GTC 45">
        Los pasos, el alcance y los controles de esta metodología se toman de la
        matriz GTC 45 que ya está cargada en la aplicación. Revisa, complementa
        la aprobación y guarda; no necesitas crear la metodología desde cero.{' '}
        <Link to="/app/sst/riesgos">Abrir la matriz GTC 45</Link>.
      </Alert>

      <details className="policy-legal-checklist">
        <summary>Actualización, cancerígenos y participación (art. 2.2.4.6.15)</summary>
        <ul className="standard-doc-checklist">
          <li>
            Revisión y actualización anual de la identificación de peligros,
            evaluación y valoración de riesgos.
          </li>
          <li>
            Actualización ante accidente de trabajo mortal, evento catastrófico
            o cambios en procesos, instalaciones, maquinaria o equipos.
          </li>
          <li>
            Priorizar agentes potencialmente cancerígenos, independientemente de
            su dosis o nivel de exposición.
          </li>
          <li>
            Participación y compromiso de todos los niveles de la empresa e
            informe de resultados al COPASST o Vigía.
          </li>
          <li>
            Identificar y relacionar los trabajadores de alto riesgo del
            Decreto 2090 de 2003.
          </li>
        </ul>
      </details>

      {isLoading && (
        <p className="table-secondary">Cargando la matriz GTC 45…</p>
      )}
      {isError && (
        <Alert tone="error">
          No se pudo consultar la matriz GTC 45. Verifica la conexión y vuelve a
          intentar.
        </Alert>
      )}

      <div className="stats-grid gtc45-summary">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Peligros evaluados</span>
          <strong className="stat-value">{assessments.length}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Riesgos importantes o intolerables</span>
          <strong className="stat-value">{highRisk.length}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Controles registrados</span>
          <strong className="stat-value">{totalControls}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Exposiciones de trabajadores</span>
          <strong className="stat-value">{exposedWorkers}</strong>
        </article>
      </div>

      <div className="gtc45-levels">
        {LEVEL_ORDER.map((level) => {
          const band = riskMatrix?.levels.find((item) => item.level === level);
          return (
            <span
              key={level}
              className={`gtc45-level gtc45-level--${level}`}
              style={band ? { borderColor: band.color } : undefined}
              title={band?.interpretation ?? undefined}
            >
              <strong>{levelCounts.get(level) ?? 0}</strong>
              {LEVEL_LABELS[level]}
            </span>
          );
        })}
      </div>

      {factors.length > 0 && (
        <p className="table-secondary">
          Factores presentes:{' '}
          {factors
            .map(
              (factor) =>
                `${FACTOR_LABELS[factor.factor] ?? factor.factor} (${factor.count})`,
            )
            .join(' · ')}
          .
        </p>
      )}

      {assessments.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide gtc45-table">
            <thead>
              <tr>
                <th>Área / proceso</th>
                <th>Tarea</th>
                <th>Peligro</th>
                <th>Factor</th>
                <th>Nivel</th>
                <th>Controles</th>
              </tr>
            </thead>
            <tbody>
              {[...assessments]
                .sort((a, b) => b.risk_score - a.risk_score)
                .slice(0, 10)
                .map((assessment) => (
                  <tr key={assessment.id}>
                    <td>
                      <div className="table-primary">
                        {assessment.area_name ?? assessment.process ?? 'General'}
                      </div>
                      <div className="table-secondary">
                        {assessment.process ?? 'Sin proceso'}
                      </div>
                    </td>
                    <td>{assessment.task}</td>
                    <td>{assessment.hazard_name}</td>
                    <td>{FACTOR_LABELS[assessment.factor] ?? assessment.factor}</td>
                    <td>
                      <span
                        className={`badge gtc45-badge gtc45-badge--${assessment.risk_level}`}
                      >
                        {LEVEL_LABELS[assessment.risk_level] ??
                          assessment.risk_level}
                      </span>
                    </td>
                    <td>{assessment.control_count}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="la matriz GTC 45"
    />
  );
}
