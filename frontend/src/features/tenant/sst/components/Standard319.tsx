import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.1.9');

export function Standard319(props: StandardComponentProps) {
  if (!template) return null;
  return <StandardMatrixRecord {...props} template={template} />;
}
