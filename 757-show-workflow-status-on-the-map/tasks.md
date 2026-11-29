# Tasks: Show Workflow Status on the Map

**Input**: Design documents from `757-show-workflow-status-on-the-map/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Not requested in the spec, but constitution Principle III requires verification at failure boundaries
(payload decoding, CSV stream, anonymous gating, legacy documents). A few focused tests are included for those
boundaries only.

**Organization**: Grouped by user story. Paths are relative to the repository root.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story the task belongs to (US1, US2)

## Phase 1: Setup

No setup needed: the feature extends existing libraries and apps; no new projects or dependencies.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Carry the workflow state from the database to the client. Both stories depend on it.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T001 Add `MapWorkflowState` (values, numeric codes and the resolver `hasRequestedChanges ? RequestedChanges : workflowStatus`, per data-model.md `MapWorkflowState`) in `libs/shared/v2/src/lib/models/workflow.ts`
- [x] T002 Add optional `workflowStatus` and `hasRequestedChanges` to `AssetSearchResultItem` per data-model.md `AssetSearchResultItem.workflowStatus` and `AssetSearchResultItem.hasRequestedChanges` in `libs/shared/v2/src/lib/models/search/asset-search-result.ts` and keep the schema in sync in `libs/shared/v2/src/lib/schemas/search/asset-search-result.schema.ts` (fields stay optional so legacy documents decode)
- [x] T003 Add `workflowState` to `Geometry` per data-model.md `Geometry.workflowState` and append it as the 7th token in `serializeGeometryAsCsv` in `libs/shared/v2/src/lib/models/geometry.ts` per `contracts/geometries-stream.md`
- [x] T004 [P] Expose `hasRequestedChanges` from the already-loaded `workflow` relation on the asset read model in `libs/shared/v2/src/lib/models/asset.ts` and `apps/server-asset-sg/src/features/assets/prisma-asset.ts` (no new query; default `false` when the workflow is missing)
- [x] T005 Write `workflowStatus` and `hasRequestedChanges` into the `data` payload in `mapAssetToElastic` in `apps/server-asset-sg/src/features/assets/search/asset-search-writer.service.ts` (depends on T002, T004)
- [x] T006 [P] Map the resolved `workflowState` into the `/api/geometries` stream in `mapToGeometry` in `apps/server-asset-sg/src/features/geometries/geometries.controller.ts`; the item needs the status fields from T002/T005 (depends on T001, T003, T005)
- [x] T007 [P] Parse the optional 7th token (missing/empty → unknown) in `libs/asset-viewer/src/lib/services/geometry.service.ts` (depends on T003)
- [x] T008 [P] Set `workflowState` when building `Geometry` from search results in `libs/asset-viewer/src/lib/state/asset-search/asset-search.reducer.ts` (depends on T001, T002)
- [x] T009 [P] Add a `mapAssetToWorkflowState` helper next to `access-type.ts` in `libs/asset-viewer/src/lib/utils/workflow-state.ts` (depends on T001, T002)
- [ ] T010 [P] Test CSV serialize/parse round trip incl. missing 7th token, and legacy search payload decoding without the new fields, in `libs/shared/v2/src/lib/models/geometry.spec.ts` and `libs/asset-viewer/src/lib/services/geometry.service.spec.ts` (depends on T003, T007)
- [ ] T011 [P] Test that the search writer output contains the new fields and that requested changes win over status, in `apps/server-asset-sg/src/features/assets/search/asset-search.service.spec.ts` (depends on T005)

**Checkpoint**: Status data reaches the client for both the overview stream and search results.

---

## Phase 3: User Story 1 - Color assets on the map by workflow status (Priority: P1) 🎯 MVP

**Goal**: Selecting the workflow status layer draws every asset in its status color.

**Independent Test**: Switch to the status layer; Draft, Review, Reviewed, Published and requested-changes assets
use rgb(172,180,189), rgb(245,158,11), rgb(20,175,184), rgb(16,185,129), rgb(229,57,64); unknown uses the neutral
color; Geometrie and Freigabe look unchanged.

- [x] T012 [P] [US1] Add `WorkflowState = 'workflowState'` to `libs/asset-viewer/src/lib/shared/map-configuration/custom-feature-properties.enum.ts`
- [x] T013 [US1] Create `libs/asset-viewer/src/lib/shared/map-configuration/styles/workflow-based.map-layer-style.ts` with a fill/stroke color table (fill colors as specified in data-model.md `MapWorkflowState`; darker stroke shades per research.md §7; neutral = Draft color for unknown) and `styleFunctionByWorkflow`, reusing the point/line/polygon shape helpers and z-index constants used by `access-based.map-layer-style.ts` (depends on T012)
- [x] T014 [US1] Register `'workflow'` in `LayerStyleIdentification` and `availableLayerStyles` (name key `mapLayers.workflow.name`, empty `styleItems` for now) in `libs/asset-viewer/src/lib/shared/map-configuration/map-layer-styles.ts` (depends on T013)
- [x] T015 [US1] Set `CustomFeatureProperties.WorkflowState` next to `AccessType` in the three places in `libs/asset-viewer/src/lib/components/map/map-controller.ts` (overview locations from `geometry.workflowState`, `setAssets`, `setActiveAsset`) (depends on T009, T012)
- [x] T016 [P] [US1] Add `mapLayers.workflow.name` ("Status") to `apps/client-asset-sg/src/app/i18n/{de,en,fr,it}.ts`
- [x] T017 [P] [US1] Test `styleFunctionByWorkflow` returns the specified color per state for point/line/polygon and neutral for unknown in `libs/asset-viewer/src/lib/shared/map-configuration/styles/workflow-based.map-layer-style.spec.ts` (depends on T013)

**Checkpoint**: The status layer colors the map; legend content comes next.

---

## Phase 4: User Story 2 - Legend explaining the colors (Priority: P1)

**Goal**: The legend lists the five entries with their colors, localized; the layer is not offered in anonymous mode.

**Independent Test**: With the status layer active the legend shows Draft, Review, Reviewed, Published and
Änderungen angefordert with matching colors in all languages; in anonymous mode the toggle skips the layer.

- [x] T018 [P] [US2] Add five legend swatch icons (`workflow-draft`, `workflow-in-review`, `workflow-reviewed`, `workflow-published`, `workflow-requested-changes`) in `libs/client-shared/src/lib/icons/map-styles/workflow-status.ts`, modeled on `access.ts`, and register them in `libs/client-shared/src/lib/icons/index.ts`
- [x] T019 [P] [US2] Add `mapLayers.workflow.items.{draft,inReview,reviewed,published,requestedChanges}` to `apps/client-asset-sg/src/app/i18n/{de,en,fr,it}.ts`, reusing the existing wording of `workflowStatus.*` and `workflow.requestedChanges` (de: Draft, Review, Reviewed, Veröffentlicht, Änderungen angefordert)
- [x] T020 [US2] Fill the five `styleItems` (translation keys from T019, icon keys from T018) of `availableLayerStyles.workflow` in `libs/asset-viewer/src/lib/shared/map-configuration/map-layer-styles.ts` (depends on T014, T018, T019)
- [x] T021 [US2] Skip the `workflow` layer when cycling in `handleChange` if `selectIsAnonymousMode` is true, in `libs/asset-viewer/src/lib/components/map-legend/map-legend.component.ts` (selector from `@asset-sg/client-shared`, as used in `asset-search-detail.component.ts`) (depends on T014)
- [ ] T022 [P] [US2] Test the legend cycles geometry → access → workflow → geometry for signed-in users and never selects workflow in anonymous mode, and lists five items for workflow, in `libs/asset-viewer/src/lib/components/map-legend/map-legend.component.spec.ts` (depends on T020, T021)

**Checkpoint**: Both stories work independently of each other's presentation details.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [x] T023 Run the affected Nx test and lint targets for `shared-v2`, `asset-viewer`, `client-shared` and `server-asset-sg`; fix failures
- [ ] T024 Run the manual scenarios in `757-show-workflow-status-on-the-map/quickstart.md`, including the legacy-document neutral color and the Geometrie/Freigabe regression check
- [ ] T025 Confirm the stroke shades chosen in T013 visually with the user (research.md §7)

---

## Dependencies & Execution Order

- Phase 2 blocks everything. Within it: T001 → T003/T008/T009; T002 + T004 → T005 → T006; T003 → T007 → T010; T005 → T011.
- US1 (Phase 3) needs T009 and T012; US2 (Phase 4) needs T014 from US1 for the registry entry; otherwise the stories touch different files.
- Polish after both stories.

### Parallel Opportunities

- Foundational: T004, T006, T007, T008, T009, T010, T011 once their predecessors are done.
- US1: T012, T016, T017. US2: T018, T019, T022.

## Parallel Example: Foundational Phase

```text
After T001-T003:
Task: "Expose hasRequestedChanges on the asset read model (T004)"
Task: "Parse 7th CSV token in geometry.service.ts (T007)"
Task: "Set workflowState in asset-search.reducer.ts (T008)"
Task: "Add workflow-state helper in libs/asset-viewer/src/lib/utils/workflow-state.ts (T009)"
```

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 2 (data path).
2. Complete Phase 3: colored map. Validate with the manual scenario 1.
3. Add Phase 4 (legend + anonymous gating) before release; the colors without a legend are not shippable.

### Notes

- No database migration. Legacy index documents render neutrally until the existing index sync runs (research.md §4).
- Keep existing Geometrie and Freigabe behavior untouched (Principle I).
