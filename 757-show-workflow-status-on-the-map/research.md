# Research: Show Workflow Status on the Map

## 1. How does workflow status reach the map?

- **Decision**: Add `workflowStatus` and `hasRequestedChanges` to the asset search result item (the JSON `data`
  field stored per asset in the search index) and to the `Geometry` overview record streamed by
  `POST /api/geometries`.
- **Rationale**: The map already builds features from exactly these two sources (`setAssets` from search result
  items; `setGeometries`/overview from the geometries stream, `isPublic` → `accessType` today). The indexer already
  loads the asset together with its workflow (`workflowStatus` on `Asset`, `status` in the index), so no extra query.
- **Alternatives considered**: Fetch status per asset on demand (N round trips, violates Principle V); a separate
  status endpoint joined client-side (extra scan and payload); reading status from the indexed `status` keyword field
  (not part of the returned `data` payload).

## 2. Where does "requested changes" come from?

- **Decision**: Carry `hasRequestedChanges` from the `workflow` table into the `Asset` read model used by the
  indexer, and into the search `data` payload.
- **Rationale**: Only `workflow.has_requested_changes` holds it; it is not in the index today. The asset load
  already includes `workflow` (`prisma-asset.ts`), so this is a field mapping, not a new query. Workflow
  changes already re-register the asset in the index (`workflow.service.ts`), so the flag stays current.
- **Alternatives considered**: Dedicated Elasticsearch field (unneeded; not filtered on and mapping change
  would require index recreation).

## 3. Precedence of requested changes

- **Decision**: One resolved display state per asset: if `hasRequestedChanges` is true the state is
  "requested changes", otherwise the workflow status. Resolved in a single shared helper used by both map sources.
- **Rationale**: Matches the spec assumption; keeps style functions to a single lookup.

## 4. Existing data (Principle IV)

- **Decision**: No database migration. Documents already in the search index lack the new fields; the client treats
  missing fields as "unknown" and draws the neutral color. The server's existing index sync (`startSync()` at startup,
  nightly cron `syncElasticIndexAfterExternSync`, count-based out-of-sync check) rewrites all documents.
- **Rationale**: The index is derived data; rebuilding it is already automated. Optional fields on the schema keep
  old and new documents decodable during the transition.
- **Alternatives considered**: Dedicated reindex command (redundant with existing sync); making the fields
  required (would break decoding of not-yet-synced documents).
- **Verification**: A test decodes a legacy payload (no new fields) and asserts the neutral state.

## 5. Geometries stream format

- **Decision**: Append one numeric token to each CSV line after the existing fields (status code, with the
  requested-changes state as its own code), parsed by position; missing token → unknown.
- **Rationale**: Existing format is positional with a documented quirk (empty third field). Appending keeps older
  parsing of the first six fields valid and adds a constant ~2 bytes per line.
- **Alternatives considered**: Switching to JSON lines (breaking, larger payload); two tokens (status + flag) —
  rejected as the resolved state is already a single value.

## 6. Layer visibility for anonymous users

- **Decision**: The legend's layer switcher skips the workflow layer when anonymous mode is active
  (`selectIsAnonymousMode`), the same condition under which the asset detail hides the status card.
- **Rationale**: Spec clarification: only users who can already see workflow status get the layer.
  Server-side exposure is unchanged: search results are already restricted by workgroup, and status values
  are already returned to users through search filters and aggregations. Client gating satisfies FR-001.

## 7. Colors and legend icons

- **Decision**: Fill colors exactly as specified: Draft rgb(172,180,189), Review rgb(245,158,11), Reviewed
  rgb(20,175,184), Published rgb(16,185,129), Requested changes rgb(229,57,64). Stroke (outline) colors are
  a darker shade of each hue, following the existing access style (fill `#10B981` with stroke `#064E3B`).
  Neutral fallback for unknown reuses the Draft color. Legend icons are square swatches modeled on the
  access icons, one per entry.
- **Rationale**: Existing styles pair a fill with a darker stroke for legibility on the map; the user supplied
  only fill colors. Exact stroke shades are a visual detail to confirm in review.
- **Labels**: Reuse `workflowStatus.*` and `workflow.requestedChanges` translations via a new
  `mapLayers.workflow` block (name + items) in de/en/fr/it.

## 8. Shape per geometry type

- **Decision**: Reuse the same point/line/polygon shape handling as the access style, parameterized by
  color; the new style differs only in its color table.
- **Rationale**: Principle V; avoids a fourth copy of shape logic where possible by keeping the new style
  file a thin color-table over the existing shape helpers (`makeSimpleCircle`, `makeLineShape`,
  `makeTriangleShape`).
