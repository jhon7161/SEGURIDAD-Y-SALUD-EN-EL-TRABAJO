import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.2.3');

export function Standard323(props: StandardComponentProps) {
  if (!template) return null;
  return <StandardMatrixRecord {...props} template={template} />;
}
