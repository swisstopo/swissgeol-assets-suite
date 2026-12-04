import { MapGeometry, WorkflowStatus } from '@asset-sg/shared/v2';

export const RequestedChanges = 'RequestedChanges';

export type MapWorkflowStatus = WorkflowStatus | typeof RequestedChanges;

export const mapAssetWorkflowToMapStatus = ({
  workflowStatus,
  hasRequestedChanges,
}: Pick<MapGeometry, 'workflowStatus' | 'hasRequestedChanges'>): MapWorkflowStatus => {
  if (workflowStatus === WorkflowStatus.Published) {
    return WorkflowStatus.Published;
  }
  return hasRequestedChanges ? RequestedChanges : workflowStatus;
};

const WORKFLOW_KEYS: ReadonlySet<string> = new Set(['workflowStatus', 'hasRequestedChanges']);

export const differsOnlyInWorkflowFields = (previous: object, next: object): boolean => {
  const previousEntries = Object.entries(previous);
  if (previousEntries.length !== Object.keys(next).length) {
    return false;
  }
  const nextRecord = next as Record<string, unknown>;
  return previousEntries.every(
    ([key, value]) => key in nextRecord && (WORKFLOW_KEYS.has(key) || Object.is(value, nextRecord[key])),
  );
};

export const findWorkflowOnlyChanges = <T extends { id: number }>(previous: T[], next: T[]): T[] | null => {
  if (previous.length !== next.length) {
    return null;
  }
  const changed: T[] = [];
  for (let i = 0; i < next.length; i++) {
    if (previous[i] === next[i]) {
      continue;
    }
    if (previous[i].id !== next[i].id || !differsOnlyInWorkflowFields(previous[i], next[i])) {
      return null;
    }
    changed.push(next[i]);
  }
  return changed.length === 0 ? null : changed;
};
