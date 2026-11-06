import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard333(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="3.3.3" />;
}
