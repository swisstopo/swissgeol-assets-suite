import { MapWorkflowState } from '@asset-sg/shared/v2';
import Feature from 'ol/Feature';
import { Polygon } from 'ol/geom';
import Style from 'ol/style/Style';
import { CustomFeatureProperties } from '../custom-feature-properties.enum';
import { styleFunctionByWorkflow, workflowColors } from './workflow-based.map-layer-style';

const polygonFill = (state: MapWorkflowState | undefined) => {
  const feature = new Feature(
    new Polygon([
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ]),
  );
  feature.set(CustomFeatureProperties.WorkflowState, state);
  const style = styleFunctionByWorkflow(feature, 1) as Style;
  return style.getFill()?.getColor();
};

describe('styleFunctionByWorkflow', () => {
  it('colors each state with its own color', () => {
    const fills = Object.values(MapWorkflowState)
      .filter((it): it is MapWorkflowState => typeof it === 'number')
      .map((state) => polygonFill(state));
    expect(new Set(fills).size).toBe(Object.keys(workflowColors).length);
  });

  it('shows an unknown state like a draft', () => {
    expect(polygonFill(undefined)).toEqual(polygonFill(MapWorkflowState.Draft));
  });
});
