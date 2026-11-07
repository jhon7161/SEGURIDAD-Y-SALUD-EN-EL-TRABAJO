import { StandardCommitteeRecord } from './StandardCommitteeRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('1.1.6');

export function Standard116(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardCommitteeRecord
      {...props}
      committeeType="copasst"
      template={template}
    />
  );
}
