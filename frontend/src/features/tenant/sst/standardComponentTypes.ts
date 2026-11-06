import type { SstStandardWorkspaceResponse } from '../../api/tenantApi';

export interface StandardComponentProps {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
  onChanged: () => void;
}
