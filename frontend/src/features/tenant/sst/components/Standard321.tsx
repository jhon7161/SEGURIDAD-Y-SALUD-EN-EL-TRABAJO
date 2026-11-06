import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard321(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="3.2.1" />;
}
