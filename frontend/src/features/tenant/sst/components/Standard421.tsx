import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { useGetAllRiskControlsQuery } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { buildControlImplementationRows } from '../riskControlRows';

const template = getStandardMatrixTemplate('4.2.1');

export function Standard421(props: StandardComponentProps) {
  const { data, isLoading } = useGetAllRiskControlsQuery();
  const controls = data?.items ?? [];
  const syncRows = useMemo(
    () => buildControlImplementationRows(controls),
    [controls],
  );

  if (!template) return null;

  const pending = controls.filter(
    (control) => control.status === 'pendiente',
  ).length;
  const inProgress = controls.filter(
    (control) => control.status === 'en_ejecucion',
  ).length;
  const implemented = controls.filter((control) =>
    ['verificado', 'cerrado'].includes(control.status),
  ).length;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Controles de la GTC 45">
        Esta matriz toma automáticamente todos los controles registrados en la
        GTC 45 para que registres su implementación, responsable, fecha de
        cierre y evidencia. {isLoading ? 'Cargando controles…' : `${controls.length} control(es) en total: ${pending} pendiente(s), ${inProgress} en ejecución y ${implemented} implementado(s) o cerrado(s).`}{' '}
        <Link to="/app/sst/riesgos">Abrir GTC 45</Link>.
      </Alert>
      <p className="table-secondary">
        Si agregas o cambias un control en la GTC 45, vuelve a esta matriz para
        incorporar los controles nuevos. Las filas existentes conservan lo que
        ya registraste.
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
