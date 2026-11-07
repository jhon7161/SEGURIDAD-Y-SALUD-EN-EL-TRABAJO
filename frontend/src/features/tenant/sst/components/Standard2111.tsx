import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('2.11.1');

export function Standard2111(props: StandardComponentProps) {
  if (!template) return null;
  return <StandardMatrixRecord {...props} template={template} />;
}
