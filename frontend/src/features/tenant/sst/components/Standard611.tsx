import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('6.1.1');

export function Standard611(props: StandardComponentProps) {
  if (!template) return null;
  return <StandardMatrixRecord {...props} template={template} />;
}
