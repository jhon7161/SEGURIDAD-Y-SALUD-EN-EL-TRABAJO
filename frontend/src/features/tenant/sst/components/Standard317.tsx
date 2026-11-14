import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { Standard317Screenings } from './Standard317Screenings';

const template = getStandardMatrixTemplate('3.1.7');

export function Standard317(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      renderExtraContent={(context) => (
        <Standard317Screenings context={context} />
      )}
    />
  );
}
