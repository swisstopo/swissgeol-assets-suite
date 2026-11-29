import { GeometryType, MapWorkflowState } from '@asset-sg/shared/v2';
import { FeatureLike } from 'ol/Feature';
import Fill from 'ol/style/Fill';
import Stroke from 'ol/style/Stroke';
import Style, { StyleFunction } from 'ol/style/Style';
import { CustomFeatureProperties } from '../custom-feature-properties.enum';
import { DEFAULT_LINE_WIDTHS, DEFAULT_STROKE_WIDTH, LAYER_Z_INDEX } from '../style-constants';
import { makeLineShape, makeSimpleCircle, makeTriangleShape } from '../utils';
import { getGeometryToPointRepresentationMapping, LayerStyle } from './layer-style.type';

type WorkflowStateKey = {
  draft: Style | Style[];
  inReview: Style | Style[];
  reviewed: Style | Style[];
  published: Style | Style[];
  requestedChanges: Style | Style[];
};

type LayerStyleByWorkflow = LayerStyle<WorkflowStateKey>;

interface WorkflowColors {
  rgb: [number, number, number];
  strokeColor: string;
}

export const workflowColors: Record<MapWorkflowState, WorkflowColors> = {
  [MapWorkflowState.Draft]: { rgb: [172, 180, 189], strokeColor: '#5B6470' },
  [MapWorkflowState.InReview]: { rgb: [245, 158, 11], strokeColor: '#92510A' },
  [MapWorkflowState.Reviewed]: { rgb: [20, 175, 184], strokeColor: '#0B5C61' },
  [MapWorkflowState.Published]: { rgb: [16, 185, 129], strokeColor: '#064E3B' },
  [MapWorkflowState.RequestedChanges]: { rgb: [229, 57, 64], strokeColor: '#801519' },
};

const workflowStateMapping: { [key in MapWorkflowState]: keyof WorkflowStateKey } = {
  [MapWorkflowState.Draft]: 'draft',
  [MapWorkflowState.InReview]: 'inReview',
  [MapWorkflowState.Reviewed]: 'reviewed',
  [MapWorkflowState.Published]: 'published',
  [MapWorkflowState.RequestedChanges]: 'requestedChanges',
};

const fillColor = ({ rgb }: WorkflowColors, opacity = 1.0) => `rgba(${rgb.join(', ')}, ${opacity})`;

/**
 * Builds one entry of `WorkflowStateKey` for each workflow state, using the given factory.
 */
const forEachState = (make: (colors: WorkflowColors) => Style | Style[]): WorkflowStateKey => ({
  draft: make(workflowColors[MapWorkflowState.Draft]),
  inReview: make(workflowColors[MapWorkflowState.InReview]),
  reviewed: make(workflowColors[MapWorkflowState.Reviewed]),
  published: make(workflowColors[MapWorkflowState.Published]),
  requestedChanges: make(workflowColors[MapWorkflowState.RequestedChanges]),
});

const overviewStylesWorkflow: LayerStyleByWorkflow = {
  point: {
    pointInstance: forEachState(
      (colors) =>
        new Style({
          zIndex: LAYER_Z_INDEX.POINT,
          image: makeSimpleCircle(fillColor(colors), colors.strokeColor),
        }),
    ),
    lineInstance: forEachState(
      (colors) =>
        new Style({
          zIndex: LAYER_Z_INDEX.POINT,
          image: makeLineShape(fillColor(colors), colors.strokeColor),
        }),
    ),
    polygonInstance: forEachState(
      (colors) =>
        new Style({
          zIndex: LAYER_Z_INDEX.POINT,
          image: makeTriangleShape(fillColor(colors), colors.strokeColor),
        }),
    ),
  },
  line: forEachState((colors) => [
    new Style({
      stroke: new Stroke({ color: colors.strokeColor, width: DEFAULT_LINE_WIDTHS.STROKE }),
      zIndex: LAYER_Z_INDEX.LINE,
    }),
    new Style({
      stroke: new Stroke({ color: fillColor(colors), width: DEFAULT_LINE_WIDTHS.FILL }),
      zIndex: LAYER_Z_INDEX.LINE,
    }),
  ]),
  polygon: forEachState(
    (colors) =>
      new Style({
        stroke: new Stroke({ color: colors.strokeColor, width: DEFAULT_STROKE_WIDTH }),
        fill: new Fill({ color: fillColor(colors, 0.3) }),
        zIndex: LAYER_Z_INDEX.POLYGON,
      }),
  ),
};

/**
 * Returns the point representation for a given geometry and workflow state by using the lookup table and extracting
 * the corresponding point.
 */
const getPointRepresentationForGeometry = (
  feature: FeatureLike,
  workflowStyles: keyof WorkflowStateKey,
): Style | Style[] => {
  const geomType = feature.get(CustomFeatureProperties.GeometryType) as GeometryType;
  const styleKey = getGeometryToPointRepresentationMapping()[geomType];
  return overviewStylesWorkflow.point[styleKey][workflowStyles];
};

export const styleFunctionByWorkflow: StyleFunction = (feature) => {
  const geometry = feature.getGeometry();
  if (!geometry) {
    return new Style();
  }

  // Assets with an unknown workflow state are shown like drafts.
  const workflowState =
    (feature.get(CustomFeatureProperties.WorkflowState) as MapWorkflowState | undefined) ?? MapWorkflowState.Draft;
  const workflowStyles: keyof WorkflowStateKey =
    workflowStateMapping[workflowState] ?? workflowStateMapping[MapWorkflowState.Draft];
  switch (geometry.getType()) {
    case 'Point': {
      return getPointRepresentationForGeometry(feature, workflowStyles);
    }
    case 'LineString':
      return overviewStylesWorkflow.line[workflowStyles];
    case 'Polygon':
      return overviewStylesWorkflow.polygon[workflowStyles];
    default:
      return new Style();
  }
};
