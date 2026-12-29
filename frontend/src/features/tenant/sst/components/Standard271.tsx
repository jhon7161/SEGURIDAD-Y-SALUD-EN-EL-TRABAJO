import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { SstLegalCatalogPanel } from './SstLegalCatalogPanel';

const template = getStandardMatrixTemplate('2.7.1');

export function Standard271(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      showExamples={false}
      splitHeader
      headerContent={({ rows, canEdit, appendRows }) => (
        <SstLegalCatalogPanel
          rows={rows}
          canEdit={canEdit}
          appendRows={appendRows}
          year={props.workspace.year}
        />
      )}
    />
  );
}
