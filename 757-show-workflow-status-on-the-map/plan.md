# Implementation Plan: Show Workflow Status on the Map

**Branch**: `757-show-workflow-status-on-the-map` | **Date**: 2026-11-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `757-show-workflow-status-on-the-map/spec.md`

## Summary

Add a third map layer style, "workflow status", next to the existing `geometry` and `access` styles. Each
asset geometry is colored by the asset's workflow status (Draft, Review, Reviewed, Published) or, when changes
were requested, by a dedicated "requested changes" color. The legend lists the five entries. The layer is only
offered to non-anonymous users, matching where workflow status is already shown. The status and the
requested-changes flag are carried to the map through the existing asset search result item (`data` payload in
the search index) and the existing `/api/geometries` overview stream; no new endpoint and no database migration
are needed. Existing index documents get the new fields through the search index sync that already runs on
server start and nightly (see [research.md](./research.md)).

## Technical Context

**Language/Version**: TypeScript (Angular 20 client, NestJS server), Nx monorepo

**Primary Dependencies**: OpenLayers (map styles), `@ngneat/svg-icon` (legend icons), `@ngx-translate`, NgRx,
Elasticsearch client, Prisma, `@swissgeol/ui-core` (`WorkflowStatus`)

**Storage**: PostgreSQL (`workflow.status`, `workflow.has_requested_changes`, unchanged), Elasticsearch asset index
(`data` JSON payload extended; `data` is not an indexed field, so the index mapping is unchanged)

**Testing**: Jest (`*.spec.ts`) in `libs/asset-viewer`, `libs/shared/v2`, `apps/server-asset-sg`

**Target Platform**: Web (Angular SPA) + Node server

**Project Type**: Web application (Nx monorepo: `apps/client-asset-sg`, `apps/server-asset-sg`, `libs/*`)

**Performance Goals**: `/api/geometries` streams every geometry of every visible asset; the extra field must add a
constant number of bytes per line and no extra queries or passes (linear in geometries, as today).

**Constraints**: Existing Geometrie/Freigabe rendering and the existing CSV/search contracts stay compatible;
documents indexed before the change have no status data until synced and must render neutrally, not break.

**Scale/Scope**: Up to ~100M-limit geometry stream (current server limit); one new style, 5 legend entries,
4 locales (de, en, fr, it).

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                           | Assessment                                                                                                                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Preserve Existing Behavior       | PASS. New style is additive; `defaultLayerStyle` stays `geometry`; existing styles untouched. New CSV/payload fields are appended/optional so old parsers and cached payloads keep working.                                                               |
| II. Respect Module Boundaries       | PASS. Client changes stay in `libs/asset-viewer` (styles, legend, map controller, geometry service) and `libs/client-shared` (icons); shared types in `libs/shared/v2`; server changes in `apps/server-asset-sg/src/features/{assets/search,geometries}`. |
| III. Verify at Failure Boundaries   | PASS. Boundaries that can fail: index document → search result decoding, geometries CSV serialize/parse, anonymous-mode layer gating, legacy documents without status. Each gets a test (see quickstart).                                                 |
| IV. Existing Data in Schema Changes | PASS. No DB schema change. The index `data` payload gains fields; legacy documents are brought up to date by the existing full index sync (`startSync()` on boot, nightly cron, out-of-sync check) and render neutrally until then.                       |
| V. Simple and Efficient             | PASS. Status travels in data already fetched (asset load for indexing already joins `workflow`); one extra token per CSV line; style lookup is an O(1) map. No extra round trips or scans.                                                                |
| VI. Self-Explaining Code            | PASS. Names carry meaning; comments only for the requested-changes precedence and the legacy-document fallback.                                                                                                                                           |

Post-design re-check: PASS (no violations; Complexity Tracking not needed).

## Project Structure

### Documentation (this feature)

```text
757-show-workflow-status-on-the-map/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── geometries-stream.md
│   └── asset-search-result-item.md
└── tasks.md             # created later by /speckit-tasks
```

### Source Code (repository root)

```text
libs/shared/v2/src/lib/
├── models/geometry.ts                      # Geometry gains workflow fields; CSV serialize
├── models/search/asset-search-result.ts    # AssetSearchResultItem gains workflow fields
├── schemas/search/asset-search-result.schema.ts
└── models/workflow.ts                      # shared map-status mapping (status + requested changes)

apps/server-asset-sg/src/features/
├── assets/search/asset-search-writer.service.ts   # write fields into `data`
├── assets/prisma-asset.ts / asset model            # expose hasRequestedChanges to the writer
└── geometries/geometries.controller.ts             # map fields into the CSV stream

libs/asset-viewer/src/lib/
├── shared/map-configuration/
│   ├── custom-feature-properties.enum.ts           # WorkflowStatus property
│   ├── map-layer-styles.ts                         # `workflow` style + legend items
│   └── styles/workflow-based.map-layer-style.ts    # new style function
├── components/map/map-controller.ts                # set property on features (3 places)
├── components/map-legend/map-legend.component.ts   # skip layer for anonymous users
├── services/geometry.service.ts                    # parse extra CSV field
├── state/asset-search/asset-search.reducer.ts      # build Geometry with status
└── utils/                                          # status mapping helper (like access-type.ts)

libs/client-shared/src/lib/icons/map-styles/workflow-status.ts   # 5 legend icons, registered in icons/index.ts
apps/client-asset-sg/src/app/i18n/{de,en,fr,it}.ts               # mapLayers.workflow.*
```

**Structure Decision**: Follow the existing per-layer pattern (one style file, one icon file, one `mapLayers.*`
translation block, one entry in `availableLayerStyles`). No new modules or boundaries.

## Complexity Tracking

No constitution violations; nothing to justify.
