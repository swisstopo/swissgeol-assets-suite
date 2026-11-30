jest.mock('./styles/access-based.map-layer-style', () => ({ styleFunctionByAccess: jest.fn() }));
jest.mock('./styles/geometry-based.map-layer-style', () => ({ styleFunctionByGeometry: jest.fn() }));
jest.mock('./styles/workflow-based.map-layer-style', () => ({ styleFunctionByWorkflowStatus: jest.fn() }));

import { nextLayerStyle } from './map-layer-styles';

describe(nextLayerStyle, () => {
  it('cycles through all modes for authenticated users', () => {
    expect(nextLayerStyle('geometry', false)).toBe('access');
    expect(nextLayerStyle('access', false)).toBe('workflowStatus');
    expect(nextLayerStyle('workflowStatus', false)).toBe('geometry');
  });

  it('skips the workflow status mode for anonymous users', () => {
    expect(nextLayerStyle('geometry', true)).toBe('access');
    expect(nextLayerStyle('access', true)).toBe('geometry');
  });
});
