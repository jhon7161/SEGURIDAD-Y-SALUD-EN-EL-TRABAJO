import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard123(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="1.2.3" />;
}
