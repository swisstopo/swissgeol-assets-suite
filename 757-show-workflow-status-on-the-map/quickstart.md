# Quickstart: Validate Workflow Status Map Layer

## Prerequisites

- Dependencies installed; local stack running via `development/docker-compose.yaml` (db + elasticsearch).
  Note: it shares containers and ports with `development/docker-compose.test.yaml`; run only one at a time.
- Seeded assets covering Draft, InReview, Reviewed and Published, plus at least one asset with requested changes.
- Search index synced (happens on server start).

## Automated checks

- Shared model/serialization: geometry CSV round trip includes the workflow token; missing token → unknown.
- Server: search writer output for an asset contains `workflowStatus` and `hasRequestedChanges`;
  geometries controller maps requested changes to the dedicated state.
- Client: style function returns the specified color per state (and neutral for unknown); `availableLayerStyles`
  has five workflow legend items; legend skips the workflow layer in anonymous mode.
- Run the affected Nx test targets for `shared-v2`, `asset-viewer` and `server-asset-sg`.

## Manual scenarios

1. Sign in, open the map, switch layers with the legend toggle until "Status" is shown. Each seeded asset uses its
   specified color (Draft, Review, Reviewed, Published, Änderungen angefordert).
2. The legend lists exactly these five entries with the same colors; switch language and confirm labels.
3. Switch back to Geometrie and Freigabe; rendering is identical to before.
4. Start the app in anonymous mode; the toggle never offers the Status layer.
5. With a not-yet-synced document (legacy payload), the asset is visible in the neutral color.
6. Change an asset's status or request changes; after the index updates, the color changes on the next load.
