import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { useGetAllRiskControlsQuery } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { buildControlVerificationRows } from '../riskControlRows';

const template = getStandardMatrixTemplate('4.2.2');

export function Standard422(props: StandardComponentProps) {
  const { data, isLoading } = useGetAllRiskControlsQuery();
  const controls = data?.items ?? [];
  const syncRows = useMemo(
    () => buildControlVerificationRows(controls),
    [controls],
  );

  if (!template) return null;

  const implemented = controls.filter((control) =>
    ['verificado', 'cerrado'].includes(control.status),
  ).length;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Verificación de los controles de la GTC 45">
        Aquí aparecen todos los controles de la GTC 45 con su estado,
        responsable, vencimiento y evidencia. Registra la verificación con los
        trabajadores: fecha, resultado, hallazgos, acciones y evidencia.{' '}
        {isLoading
          ? 'Cargando controles…'
          : `${controls.length} control(es) en total; ${implemented} implementado(s) o cerrado(s).`}{' '}
        <Link to="/app/sst/riesgos">Abrir GTC 45</Link>.
      </Alert>
      <p className="table-secondary">
        La verificación es la evidencia de que los trabajadores conocen y
        aplican los controles. Si un control cambia en la GTC 45, vuelve a esta
        matriz para actualizar la verificación.
      </p>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      showExamples={false}
      syncRows={syncRows}
      syncLabel="los controles de la GTC 45"
    />
  );
}
