import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard112(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="1.1.2" />;
}
