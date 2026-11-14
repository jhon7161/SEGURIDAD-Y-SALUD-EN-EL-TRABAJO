import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { Standard291Documents } from './Standard291Documents';

const template = getStandardMatrixTemplate('2.9.1');

export function Standard291(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      renderExtraContent={(context) => (
        <Standard291Documents context={context} />
      )}
    />
  );
}
