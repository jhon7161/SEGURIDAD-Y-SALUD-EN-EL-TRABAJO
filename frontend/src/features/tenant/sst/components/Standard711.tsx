import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard711(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="7.1.1" />;
}
