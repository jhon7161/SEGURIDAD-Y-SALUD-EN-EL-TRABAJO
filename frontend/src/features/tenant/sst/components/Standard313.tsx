import { useMemo } from 'react';
import {
  useGetEppOverviewQuery,
  useGetProfesiogramsQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.1.3');

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

export function Standard313(props: StandardComponentProps) {
  const { data: profesiograms } = useGetProfesiogramsQuery();
  const { data: epp, isLoading: loadingEpp } = useGetEppOverviewQuery();

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!profesiograms || loadingEpp) return [];
    const positionNames = new Map(
      profesiograms.positions.map((position) => [position.id, position.name]),
    );
    const eppByPosition = new Map<string, string[]>();
    for (const item of epp?.matrix ?? []) {
      const current = eppByPosition.get(item.position_id) ?? [];
      current.push(item.epp_name);
      eppByPosition.set(item.position_id, current);
    }

    return profesiograms.profesiograms
      .filter((profesiogram) => profesiogram.status !== 'inactive')
      .map((profesiogram) => {
        const position =
          positionNames.get(profesiogram.position_id) ??
          profesiogram.risks[0]?.position_name ??
          'Cargo sin nombre';
        const tasks = unique(profesiogram.risks.map((risk) => risk.task));
        const environments = unique(
          profesiogram.risks.map((risk) => risk.area_name),
        );
        const risks = unique(
          profesiogram.risks.map(
            (risk) =>
              `${risk.hazard_name} (${risk.factor}, ${risk.risk_level})`,
          ),
        );
        const eppNames = unique(
          eppByPosition.get(profesiogram.position_id) ?? [],
        );
        const exams = profesiogram.exams
          .map(
            (exam) =>
              `${exam.exam_type}${exam.frequency_months ? ` cada ${exam.frequency_months} meses` : ''}`,
          )
          .join('; ');

        return {
          id: newMatrixRowId(),
          source_ref: `profesiogram:${profesiogram.id}`,
          cells: {
            position,
            tasks: tasks.join('; '),
            environment: environments.join('; '),
            risks: risks.join('; '),
            epp: eppNames.join('; '),
            restrictions:
              profesiogram.notes ??
              (exams ? `Exámenes del profesiograma: ${exams}` : ''),
            doctor: 'Médico o IPS ocupacional',
            sent_date: profesiogram.effective_from,
            evidence: `Profesiograma v${profesiogram.version} · ${profesiogram.status}`,
          },
        };
      });
  }, [epp?.matrix, loadingEpp, profesiograms]);

  if (!template) return null;

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      seedRows={seedRows}
      seedLabel="los perfiles de cargo y el profesiograma"
    />
  );
}
