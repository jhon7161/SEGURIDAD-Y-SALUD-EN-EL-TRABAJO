import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetHygieneLimitsQuery,
  useGetHygieneMeasurementsQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('4.1.4');

export function Standard414(props: StandardComponentProps) {
  const { data: measurements } = useGetHygieneMeasurementsQuery({
    year: props.workspace.year,
  });
  const { data: limits, isLoading: loadingLimits } = useGetHygieneLimitsQuery();

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!measurements || loadingLimits) return [];
    return [...(measurements.items ?? [])]
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at))
      .map((measurement) => {
        const type = limits?.labels[measurement.factor] ?? measurement.factor;
        const limit =
          measurement.limit_value != null
            ? `${measurement.limit_value} ${measurement.unit}${
                measurement.limit_reference
                  ? ` (${measurement.limit_reference})`
                  : ''
              }`
            : '';
        return {
          id: newMatrixRowId(),
          source_ref: `hygiene:${measurement.id}`,
          cells: {
            measurement_type: type,
            area: measurement.area_name,
            measurement_date: measurement.measured_at.slice(0, 10),
            provider:
              measurement.instrument ??
              measurement.method ??
              'Medición de higiene ocupacional',
            result: `${measurement.value} ${measurement.unit}`,
            limit_value: limit,
            interpretation: `${measurement.result}${
              measurement.notes ? ` · ${measurement.notes}` : ''
            }`,
            evidence: measurement.evidence_path
              ? 'PDF cargado en Higiene ocupacional'
              : 'Registro de Higiene ocupacional',
          },
        };
      });
  }, [limits?.labels, loadingLimits, measurements]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Matriz alimentada por Higiene ocupacional">
        Las mediciones ambientales, químicas, físicas y biológicas se toman de
        los registros de Higiene ocupacional. Revisa, completa el proveedor y
        guarda; no necesitas crear la matriz desde cero.{' '}
        <Link to="/app/sst/riesgos?seccion=higiene">Abrir Higiene ocupacional</Link>.
      </Alert>
      <p className="table-secondary">
        {measurements?.items.length ?? 0} medición(es) registrada(s) en el año
        evaluado.
      </p>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="las mediciones de Higiene ocupacional"
    />
  );
}
