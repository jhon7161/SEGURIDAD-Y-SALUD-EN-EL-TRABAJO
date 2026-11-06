import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard512(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="5.1.2" />;
}
