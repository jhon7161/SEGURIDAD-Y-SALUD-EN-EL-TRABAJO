import type { SstStandardWorkspaceResponse } from '../../api/tenantApi';
import { StandardEvidencePanel } from './StandardEvidencePanel';

interface StandardSupportPanelsProps {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
  onChanged: () => void;
}

export function StandardSupportPanels({
  workspace,
  canManage,
  onChanged,
}: StandardSupportPanelsProps) {
  return (
    <StandardEvidencePanel
      workspace={workspace}
      canManage={canManage}
      onChanged={onChanged}
    />
  );
}
