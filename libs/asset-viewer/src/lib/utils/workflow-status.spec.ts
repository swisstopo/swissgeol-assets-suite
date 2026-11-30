import { WorkflowStatus } from '@asset-sg/shared/v2';
import {
  findWorkflowOnlyChanges,
  differsOnlyInWorkflowFields,
  mapAssetWorkflowToMapStatus,
  RequestedChanges,
} from './workflow-status';

describe(findWorkflowOnlyChanges, () => {
  const geometries = [{ id: 'g1' }];
  const a = { id: 1, isPublic: false, geometries, workflowStatus: WorkflowStatus.Draft, hasRequestedChanges: false };
  const b = { id: 2, isPublic: false, geometries, workflowStatus: WorkflowStatus.Draft, hasRequestedChanges: false };

  it('returns the items that changed in their workflow fields only', () => {
    const a2 = { ...a, workflowStatus: WorkflowStatus.InReview };
    expect(findWorkflowOnlyChanges([a, b], [a2, b])).toEqual([a2]);
  });

  it.each([
    ['a field other than the workflow fields changes', { ...a, isPublic: true }],
    [
      'the workflow and another field change together',
      { ...a, isPublic: true, workflowStatus: WorkflowStatus.Reviewed },
    ],
    ['a nested reference changes', { ...a, geometries: [...geometries], hasRequestedChanges: true }],
  ])('returns null if %s', (_, changed) => {
    expect(findWorkflowOnlyChanges([a, b], [changed, b])).toBeNull();
  });

  it('returns null if nothing changed, or if items are added, removed or reordered', () => {
    expect(findWorkflowOnlyChanges([a, b], [a, b])).toBeNull();
    expect(findWorkflowOnlyChanges([a, b], [a])).toBeNull();
    expect(findWorkflowOnlyChanges([a, b], [b, a])).toBeNull();
  });
});

describe(differsOnlyInWorkflowFields, () => {
  it('rejects objects with a different set of keys', () => {
    expect(differsOnlyInWorkflowFields({ workflowStatus: 'Draft' }, { workflowStatus: 'Draft', extra: 1 })).toBe(false);
  });
});

describe(mapAssetWorkflowToMapStatus, () => {
  it.each([
    [WorkflowStatus.Draft, false, WorkflowStatus.Draft],
    [WorkflowStatus.InReview, false, WorkflowStatus.InReview],
    [WorkflowStatus.Reviewed, false, WorkflowStatus.Reviewed],
    [WorkflowStatus.Published, false, WorkflowStatus.Published],
    [WorkflowStatus.Draft, true, RequestedChanges],
    [WorkflowStatus.InReview, true, RequestedChanges],
    [WorkflowStatus.Reviewed, true, RequestedChanges],
    [WorkflowStatus.Published, true, WorkflowStatus.Published],
  ])('maps %s with requested changes = %s to %s', (workflowStatus, hasRequestedChanges, expected) => {
    expect(mapAssetWorkflowToMapStatus({ workflowStatus, hasRequestedChanges })).toEqual(expected);
  });
});
