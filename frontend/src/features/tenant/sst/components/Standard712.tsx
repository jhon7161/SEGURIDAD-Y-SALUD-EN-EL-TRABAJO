import { StandardRecordComponent } from '../StandardRecordComponent';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard712(props: StandardComponentProps) {
  return <StandardRecordComponent {...props} standardCode="7.1.2" />;
}
