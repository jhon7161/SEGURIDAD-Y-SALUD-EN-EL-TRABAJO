import { useMemo } from 'react';
import { useGetSstSelfAssessmentQuery } from '../../../api/tenantApi';
import { useSstDashboardAttention } from '../useSstDashboardAttention';
import { useSstIndicatorFamilies } from '../useSstIndicatorFamilies';
import type { AssistantCompanyContext } from './types';

interface UseSstAssistantContextOptions {
  year: number;
  hasSstRead: boolean;
}

/**
 * Reúne el contexto agregado de la empresa para el asistente.
 *
 * Solo se monta cuando el panel está abierto. Reutiliza los mismos hooks y
 * caché que el Dashboard, Mediciones y la autoevaluación; no crea endpoints
 * nuevos ni consulta datos clínicos individuales.
 */
export function useSstAssistantContext({
  year,
  hasSstRead,
}: UseSstAssistantContextOptions): AssistantCompanyContext {
  const enabled = hasSstRead;
  const assessmentQuery = useGetSstSelfAssessmentQuery(
    { year },
    { skip: !enabled },
  );
  const attention = useSstDashboardAttention(year, enabled);
  const families = useSstIndicatorFamilies(year, { enabled });

  const indicatorRows = useMemo(
    () => [
      ...families.structureRows,
      ...families.processRows,
      ...families.resultRows,
    ],
    [families.structureRows, families.processRows, families.resultRows],
  );

  return useMemo<AssistantCompanyContext>(
    () => ({
      enabled,
      isLoading:
        enabled &&
        (assessmentQuery.isLoading ||
          attention.isLoading ||
          families.isLoading),
      isError:
        enabled &&
        (assessmentQuery.isError || attention.isError || families.isError),
      year,
      assessment: assessmentQuery.data ?? null,
      attention: enabled ? attention : null,
      indicatorRows,
      indicatorsLoading: enabled && families.isLoading,
    }),
    [
      assessmentQuery.data,
      assessmentQuery.isError,
      assessmentQuery.isLoading,
      attention,
      enabled,
      families.isError,
      families.isLoading,
      indicatorRows,
      year,
    ],
  );
}
