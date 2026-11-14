import type { SstStandardWorkspaceResponse } from '../../api/tenantApi';
import { StandardEvidencePanel } from './StandardEvidencePanel';
import { StandardOverridePanel } from './StandardOverridePanel';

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
    <div className="standard-support-grid">
      <div className="standard-support-grid__main">
        <StandardEvidencePanel
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
        />
      </div>
      <div className="standard-support-grid__side">
        <StandardOverridePanel
          key={workspace.standard.code}
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
        />
      </div>
    </div>
  );
}
