import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { useGetSstEquipmentEventsQuery } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { buildEquipmentInspectionRows } from '../equipmentRows';
import { SstEquipmentPanel } from '../SstEquipmentPanel';

const template = getStandardMatrixTemplate('4.2.4');

export function Standard424(props: StandardComponentProps) {
  const { data } = useGetSstEquipmentEventsQuery({});
  const syncRows = useMemo(
    () => buildEquipmentInspectionRows(data?.items ?? []),
    [data?.items],
  );
  const canEdit = props.canManage && props.workspace.can_edit;

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Inspecciones y programa de seguridad industrial">
        Registra las inspecciones sistemáticas a instalaciones, maquinaria y
        equipos. Los hallazgos y acciones alimentan el programa de seguridad
        industrial y el plan de mejoramiento. Desde aquí puedes abrir el
        programa de mantenimiento y seguridad industrial:{' '}
        <Link to="/app/sst?seccion=estandares&estandar=4.2.5&tab=registro">
          abrir programa de seguridad industrial (4.2.5)
        </Link>
        {' · '}
        <Link to="/app/sst/mejora?type=mantenimiento&standard=4.2.5&new=1">
          registrar mantenimiento
        </Link>
        .
      </Alert>
      <p className="table-secondary">
        Si un equipo o una instalación requiere mantenimiento, usa el panel de
        equipos y el programa 4.2.5. Las inspecciones nuevas se incorporan
        automáticamente a esta matriz.
      </p>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      syncRows={syncRows}
      syncLabel="las inspecciones de equipos"
      renderExtraContent={() => <SstEquipmentPanel canManage={canEdit} />}
    />
  );
}
