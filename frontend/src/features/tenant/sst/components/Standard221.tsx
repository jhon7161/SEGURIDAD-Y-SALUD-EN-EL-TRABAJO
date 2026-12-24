import { useMemo } from 'react';
import { formatDate } from '../../../../lib/format';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { SstPlanningChain } from '../SstPlanningChain';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  legalObjectiveCoverage,
  matchesMinimumObjective,
  minimumObjectiveRows,
  MINIMUM_POLICY_OBJECTIVES,
  missingMinimumObjectives,
  objectiveFromRow,
  type PolicyObjective,
} from '../planning';
import { useSstPlanningContext } from '../useSstPlanningContext';

const template = getStandardMatrixTemplate('2.2.1');

export function Standard221({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const planning = useSstPlanningContext(workspace.year);
  const minimumRows = useMemo(() => minimumObjectiveRows(), []);
  if (!template) return null;

  return (
    <>
      <SstPlanningChain
        steps={planning.steps}
        warning={planning.warning}
        loading={planning.isLoading}
        compact
      />
      <StandardMatrixRecord
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
        template={template}
        seedRows={minimumRows}
        seedLabel="los objetivos mínimos del Decreto 1072"
        showExamples={false}
        headerContent={({ rows, canEdit, appendRows }) => {
          const objectives = rows
            .map((row, index) => objectiveFromRow(row, index))
            .filter((item): item is PolicyObjective => Boolean(item));
          const coverage = legalObjectiveCoverage(objectives);
          const missing = missingMinimumObjectives(objectives);
          return (
            <div className="objectives-context">
              <div className="objectives-context__policy">
                <div>
                  <span className="stat-label">Política que da origen</span>
                  {planning.isLoading ? (
                    <strong>Cargando política…</strong>
                  ) : planning.policy?.exists ? (
                    <>
                      <strong>
                        {planning.policy.published_at
                          ? `Versión ${planning.policy.version ?? 'vigente'}`
                          : 'Borrador sin publicar'}
                      </strong>
                      <span className="table-secondary">
                        {planning.policy.policy_date
                          ? `Fecha: ${formatDate(planning.policy.policy_date)} · `
                          : ''}
                        {planning.policy.signed_by
                          ? `Firmada por: ${planning.policy.signed_by}`
                          : 'Sin firmante registrado'}
                      </span>
                    </>
                  ) : (
                    <>
                      <strong>Sin política creada</strong>
                      <span className="table-secondary">
                        Los objetivos deben expresarse de conformidad con la
                        política del SG-SST (art. 2.2.4.6.18).
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="objectives-context__legal">
                <div className="objectives-context__legal-head">
                  <div>
                    <strong>
                      Objetivos mínimos de la política · {coverage.present}/
                      {coverage.total}
                    </strong>
                    <p className="table-secondary">
                      El artículo 2.2.4.6.7 exige que la política incluya estos
                      tres objetivos. Puedes ajustar el indicador, la meta, el
                      periodo y el responsable.
                    </p>
                  </div>
                  {canEdit && missing.length > 0 && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => appendRows(minimumRows)}
                    >
                      Agregar faltantes
                    </button>
                  )}
                </div>
                <ul>
                  {MINIMUM_POLICY_OBJECTIVES.map((minimum) => {
                    const present = objectives.some((objective) =>
                      matchesMinimumObjective(objective, minimum),
                    );
                    return (
                      <li
                        key={minimum.key}
                        className={
                          present
                            ? 'objectives-context__legal-item objectives-context__legal-item--ok'
                            : 'objectives-context__legal-item'
                        }
                      >
                        <span aria-hidden="true">{present ? '✓' : '○'}</span>
                        <span>{minimum.objective}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          );
        }}
      />
    </>
  );
}
