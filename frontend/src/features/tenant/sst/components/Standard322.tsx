import { useMemo } from 'react';
import {
  useGetSstManagementRecordsQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  AtelInvestigationsPanel,
  buildAtelRows,
} from './AtelInvestigationsPanel';

const template = getStandardMatrixTemplate('3.2.2');

export function Standard322(props: StandardComponentProps) {
  const canManage = props.canManage && props.workspace.can_edit;
  const { data } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
    standard_code: '3.2.2',
  });

  const records = useMemo(
    () =>
      (data?.items ?? []).filter((record) =>
        record.standard_codes.includes('3.2.2'),
      ),
    [data?.items],
  );

  const seedRows = useMemo<SstMatrixRow[]>(
    () => buildAtelRows(records),
    [records],
  );

  if (!template) return null;

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={
        <AtelInvestigationsPanel
          standardCode="3.2.2"
          canManage={canManage}
        />
      }
      seedRows={seedRows}
      seedLabel="las investigaciones AT/EL cargadas"
    />
  );
}
