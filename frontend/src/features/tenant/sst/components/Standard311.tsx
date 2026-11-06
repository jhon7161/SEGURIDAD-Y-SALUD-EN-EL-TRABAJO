import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard311(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="3.1.1" />;
}
