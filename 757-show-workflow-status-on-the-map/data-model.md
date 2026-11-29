# Data Model: Show Workflow Status on the Map

No database schema change. Existing source data: `workflow.status` and `workflow.has_requested_changes`.

## MapWorkflowState (new, shared type)

Single resolved display state of an asset on the map.

| Value              | Meaning                                               | Color                 |
| ------------------ | ----------------------------------------------------- | --------------------- |
| `Draft`            | Workflow status Draft                                 | rgb(172, 180, 189)    |
| `InReview`         | Workflow status Review                                | rgb(245, 158, 11)     |
| `Reviewed`         | Workflow status Reviewed                              | rgb(20, 175, 184)     |
| `Published`        | Workflow status Published                             | rgb(16, 185, 129)     |
| `RequestedChanges` | `hasRequestedChanges` is true (any underlying status) | rgb(229, 57, 64)      |
| unknown            | Fields absent (legacy index document)                 | neutral (Draft color) |

Resolution rule: `hasRequestedChanges ? RequestedChanges : workflowStatus`.

## AssetSearchResultItem (extended)

| Field                 | Type                                    | Notes                                           |
| --------------------- | --------------------------------------- | ----------------------------------------------- |
| `workflowStatus`      | `WorkflowStatus` (optional on the wire) | Missing in documents indexed before this change |
| `hasRequestedChanges` | `boolean` (optional on the wire)        | Missing in documents indexed before this change |

## Geometry (extended, overview stream record)

| Field           | Type                            | Notes                                                    |
| --------------- | ------------------------------- | -------------------------------------------------------- |
| `workflowState` | `MapWorkflowState \| undefined` | Resolved server-side; undefined when the token is absent |

## Map feature property

`CustomFeatureProperties.WorkflowState = 'workflowState'`, set next to `AccessType` wherever features are
created in `map-controller.ts` (overview locations, `setAssets`, `setActiveAsset`).

## Layer style registry

`LayerStyleIdentification` gains `'workflow'`; `availableLayerStyles.workflow` has name key
`mapLayers.workflow.name` and five items (`mapLayers.workflow.items.draft|inReview|reviewed|published|requestedChanges`)
with icon keys `workflow-draft|in-review|reviewed|published|requested-changes`.

## State transitions

Display state follows the existing workflow transitions; every change already re-registers the asset in the
search index, so the map reflects it after the next search/overview load.
