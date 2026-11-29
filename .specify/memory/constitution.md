<!--
Sync Impact Report
- Version change: (unfilled template) → 1.0.0
- Modified principles: none (initial adoption); Principles IV and V reworded before ratification
- Added sections: Principles I–VI, Engineering Standards, Development Workflow, Governance
- Removed sections: none
- Deferred TODOs: none (ratification date set to the adoption date, 2026-11-20)
-->

# swissgeol-assets-suite Constitution

## Core Principles

### I. Preserve Existing Behavior

Changes MUST NOT alter behavior that is outside the stated scope of the change. Any intentional
behavior change MUST be explicitly called out in the spec or pull request and covered by a test.

Rationale: users and integrations depend on current behavior; unintended changes are regressions.

### II. Respect Module Boundaries

New code MUST fit within the existing module boundaries and public interfaces. A module MUST NOT
reach into another module's internals. Moving or introducing a boundary MUST be justified in the
plan.

Rationale: stable boundaries keep changes local and reviewable.

### III. Verify Behavior at Failure Boundaries

Behavior MUST be verified at the boundary where it can fail (for example API endpoints, database
queries, search index integration, external services, input parsing), not only through isolated
unit logic. Tests for such behavior MUST exercise the real boundary or a faithful equivalent.

Rationale: defects concentrate at boundaries; mocked internals do not prove the integration works.

### IV. Account for Existing Data in Schema Changes

Every schema change MUST account for existing data. If the change affects indexed documents, the
plan MUST explain how they are brought up to date.

Rationale: production data outlives code; a migration that only works on empty tables is broken.

### V. Simple and Efficient Solutions

Choose the simplest solution that meets the requirement at the expected data volume. When an
operation scales with the number of assets or files, account for database round trips, repeated
scans, and memory use. Document the trade-off when a known cost could be significant.

Rationale: simplicity lowers maintenance cost, and accounting for scale keeps the system
predictable as data grows.

### VI. Self-Explaining Code over Comments

Code MUST be made readable through clear naming and structure rather than comments. A comment MUST
only be added to explain non-obvious domain behavior, a constraint, or an invariant, and MUST NOT
restate what the code does.

Rationale: comments drift from code; names and structure do not.

## Engineering Standards

- Reviewers MUST reject needless abstraction, speculative generality, and unused code.
- Operations that scale with the number of assets or files MUST be checked at review time for
  database round trips, repeated scans, and memory use.
- Schema changes MUST ship with a migration; data-affecting migrations MUST include rollback or
  recovery notes.

## Development Workflow

- Every plan MUST include a Constitution Check against Principles I–VI before design work begins
  and again after design.
- Pull requests MUST describe any behavior change, boundary change, schema change, or complexity
  exception, and how each was verified.
- Verification MUST be run before a change is considered complete.

## Governance

This constitution supersedes other development practices. Amendments require a documented change
to this file, review approval, and a migration plan for affected in-flight work. Versioning follows
semantic versioning: MAJOR for removed or redefined principles, MINOR for added or materially
expanded principles or sections, PATCH for clarifications. All pull requests and reviews MUST verify
compliance; deviations MUST be recorded with justification in the plan's complexity tracking.

**Version**: 1.0.0 | **Ratified**: 2026-11-20 | **Last Amended**: 2026-11-20
