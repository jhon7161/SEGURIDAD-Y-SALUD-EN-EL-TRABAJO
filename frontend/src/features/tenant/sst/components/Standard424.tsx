import { useMemo } from 'react';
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
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      syncRows={syncRows}
      syncLabel="las inspecciones de equipos"
      renderExtraContent={() => <SstEquipmentPanel canManage={canEdit} />}
    />
  );
}
