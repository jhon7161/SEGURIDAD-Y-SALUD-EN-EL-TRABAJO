import { SstCommunicationPanel } from '../SstCommunicationPanel';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('2.8.1');

export function Standard281(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <>
      <SstCommunicationPanel canManage={props.canManage} />
      <StandardMatrixRecord {...props} template={template} />
    </>
  );
}
