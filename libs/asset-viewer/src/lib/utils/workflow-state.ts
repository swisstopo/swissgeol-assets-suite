import { AssetSearchResultItem, resolveMapWorkflowState } from '@asset-sg/shared/v2';

export const mapAssetToWorkflowState = (asset: AssetSearchResultItem) =>
  resolveMapWorkflowState(asset.workflowStatus, asset.hasRequestedChanges);
