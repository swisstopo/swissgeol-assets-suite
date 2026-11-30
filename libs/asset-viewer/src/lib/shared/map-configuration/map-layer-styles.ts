import { StyleFunction } from 'ol/style/Style';
import { styleFunctionByAccess } from './styles/access-based.map-layer-style';
import { styleFunctionByGeometry } from './styles/geometry-based.map-layer-style';
import { styleFunctionByWorkflowStatus } from './styles/workflow-based.map-layer-style';

export type LayerStyleIdentification = 'geometry' | 'access' | 'workflowStatus';

/**
 * A LayerStyle consists of a translatable name, an OpenLayers style function that is responsible for styling the
 * data, as well as a list of LayerStyleItems which are used to display the legend.
 */
export interface LayerStyle {
  name: string;
  styleItems: LayerStyleItem[];
  styleFunction: StyleFunction;
}

/**
 * A symbolization used in the LayerStyle's style function; this entry is used to display the legend.
 */
interface LayerStyleItem {
  translationKey: string;
  iconKey: string;
  /**
   * This key is used for the filtered view to show a different icon since the
   * geometries are generalized to points there.
   */
  generalizedIconKey?: string;
}

type AvailableLayerStyles = {
  [K in LayerStyleIdentification]: LayerStyle;
};

export const availableLayerStyles: AvailableLayerStyles = {
  geometry: {
    name: 'mapLayers.geometry.name',
    styleFunction: styleFunctionByGeometry,
    styleItems: [
      {
        translationKey: 'mapLayers.geometry.items.point',
        iconKey: 'geometry-point',
      },
      {
        translationKey: 'mapLayers.geometry.items.line',
        iconKey: 'geometry-line',
        generalizedIconKey: 'geometry-line-generalized',
      },
      {
        translationKey: 'mapLayers.geometry.items.polygon',
        iconKey: 'geometry-polygon',
        generalizedIconKey: 'geometry-polygon-generalized',
      },
    ],
  },
  access: {
    name: 'mapLayers.access.name',
    styleFunction: styleFunctionByAccess,
    styleItems: [
      {
        translationKey: 'mapLayers.access.items.public',
        iconKey: 'access-public',
      },
      {
        translationKey: 'mapLayers.access.items.internal',
        iconKey: 'access-locked',
      },
    ],
  },
  workflowStatus: {
    name: 'mapLayers.workflowStatus.name',
    styleFunction: styleFunctionByWorkflowStatus,
    styleItems: [
      { translationKey: 'workflowStatus.Draft', iconKey: 'status-draft' },
      { translationKey: 'workflowStatus.InReview', iconKey: 'status-in-review' },
      { translationKey: 'workflowStatus.Reviewed', iconKey: 'status-reviewed' },
      { translationKey: 'workflowStatus.Published', iconKey: 'status-published' },
      { translationKey: 'mapLayers.workflowStatus.items.requestedChanges', iconKey: 'status-requested-changes' },
    ],
  },
};

export const defaultLayerStyle: LayerStyleIdentification = 'geometry';

const selectableLayerStyles = (isAnonymous: boolean): LayerStyleIdentification[] =>
  (Object.keys(availableLayerStyles) as LayerStyleIdentification[]).filter(
    (key) => !(key === 'workflowStatus' && isAnonymous),
  );

export const nextLayerStyle = (current: LayerStyleIdentification, isAnonymous: boolean): LayerStyleIdentification => {
  const keys = selectableLayerStyles(isAnonymous);
  return keys[(keys.indexOf(current) + 1) % keys.length];
};
