import { SstImprovementPlan } from '../SstImprovementPlan';
import type { StandardComponentProps } from '../standardComponentTypes';

export function Standard712(props: StandardComponentProps) {
  return <SstImprovementPlan {...props} standardCode="7.1.2" />;
}
