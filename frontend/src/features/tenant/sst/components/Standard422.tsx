import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard422(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="4.2.2" />;
}
