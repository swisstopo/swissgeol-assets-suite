// TODO redo in figma style
const makeWorkflowIcon = (fill: string, stroke: string) => `
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="7.5" y="7.5" width="15" height="15" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1"/>
  </svg>
`;

export const workflowDraftIcon = {
  data: makeWorkflowIcon('#ACB4BD', '#5B6470'),
  name: 'workflow-draft' as const,
};

export const workflowInReviewIcon = {
  data: makeWorkflowIcon('#F59E0B', '#92510A'),
  name: 'workflow-in-review' as const,
};

export const workflowReviewedIcon = {
  data: makeWorkflowIcon('#14AFB8', '#0B5C61'),
  name: 'workflow-reviewed' as const,
};

export const workflowPublishedIcon = {
  data: makeWorkflowIcon('#10B981', '#064E3B'),
  name: 'workflow-published' as const,
};

export const workflowRequestedChangesIcon = {
  data: makeWorkflowIcon('#E53940', '#801519'),
  name: 'workflow-requested-changes' as const,
};
