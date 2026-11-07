import { StandardCommitteeRecord } from './StandardCommitteeRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('1.1.8');

export function Standard118(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardCommitteeRecord
      {...props}
      committeeType="convivencia"
      template={template}
    />
  );
}
