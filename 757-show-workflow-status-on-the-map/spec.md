# Feature Specification: Show Workflow Status on the Map

**Feature Branch**: `757-show-workflow-status-on-the-map`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "Similarly to Geometrie-Typ and Freigabe, show the workflow status on the map using colors. Colors: Draft rgb(172, 180, 189), Review rgb(245, 158, 11), Reviewed rgb(20, 175, 184), Published rgb(16, 185, 129), Änderungen angefordert rgb(229, 57, 64). Also write the relevant legend that explains the colors."

## Clarifications

### Session 2026-11-20

- Q: Should every user be able to select the workflow status layer, or only users who can already see workflow status on assets? → A: Only users who can already see workflow status on assets.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Color assets on the map by workflow status (Priority: P1)

A user working with the map can choose "Workflow status" as a map layer, in the same way they can already choose "Geometrie" (geometry type) or "Freigabe" (access). Each asset geometry on the map is then drawn in the color of its workflow status.

**Why this priority**: This is the core of the feature; it lets users see at a glance which assets are in which stage of the workflow.

**Independent Test**: Select the workflow status layer and verify that assets with each status are drawn in the specified color.

**Acceptance Scenarios**:

1. **Given** assets in the statuses Draft, Review, Reviewed and Published, **When** the user selects the workflow status layer, **Then** each asset is drawn in rgb(172, 180, 189), rgb(245, 158, 11), rgb(20, 175, 184) and rgb(16, 185, 129) respectively.
2. **Given** an asset with requested changes, **When** the user selects the workflow status layer, **Then** it is drawn in rgb(229, 57, 64).
3. **Given** the workflow status layer is selected, **When** the user switches to Geometrie or Freigabe, **Then** the map shows the colors of that layer exactly as before.
4. **Given** the workflow status layer is selected, **When** the user applies search filters or pans and zooms the map, **Then** the colors stay consistent with each asset's status.

---

### User Story 2 - Legend explaining the colors (Priority: P1)

While the workflow status layer is active, the user sees a legend that lists each status with its color, so the colors can be interpreted without guessing.

**Why this priority**: Colors without a legend are not interpretable; the legend is explicitly requested.

**Independent Test**: Select the workflow status layer and check that the legend lists all five entries with the matching colors and labels.

**Acceptance Scenarios**:

1. **Given** the workflow status layer is selected, **When** the user looks at the legend, **Then** it shows Draft, Review, Reviewed, Published and Änderungen angefordert, each next to its color.
2. **Given** the user changes the application language, **When** the legend is displayed, **Then** the labels appear in the selected language, consistent with the existing workflow status names.
3. **Given** another layer (Geometrie or Freigabe) is selected, **When** the user looks at the legend, **Then** it shows that layer's entries, not the workflow status entries.

---

### Edge Cases

- An asset with requested changes also has an underlying workflow status; the requested-changes color takes precedence (see Assumptions).
- Assets that are not visible to the user (for example due to access restrictions) must not be revealed by their color.
- A user without permission to see workflow status never sees the layer option; if such a user's selected layer would otherwise be workflow status, the default layer is used.
- Several assets overlapping at the same location: each remains drawn in its own status color, following the same stacking behavior as the existing layers.
- An asset whose status cannot be determined must still be shown, in a neutral color, rather than disappearing from the map.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Users who can already see workflow status on assets MUST be able to select workflow status as a map coloring layer, alongside the existing Geometrie and Freigabe layers. The layer MUST NOT be offered to other users.
- **FR-002**: When the layer is active, the system MUST draw each asset in the color of its workflow status: Draft rgb(172, 180, 189), Review rgb(245, 158, 11), Reviewed rgb(20, 175, 184), Published rgb(16, 185, 129).
- **FR-003**: When the layer is active, the system MUST draw assets with requested changes ("Änderungen angefordert") in rgb(229, 57, 64).
- **FR-004**: The system MUST show a legend for the active layer that lists every workflow status entry with its color and label.
- **FR-005**: Legend labels MUST be available in all languages the application supports and MUST match the existing workflow status naming.
- **FR-006**: Selecting the workflow status layer MUST NOT change the behavior or appearance of the existing Geometrie and Freigabe layers.
- **FR-007**: Switching between layers MUST update both the map colors and the legend together.
- **FR-008**: Assets MUST appear on the map only if they would appear with the existing layers; the new layer MUST NOT expose assets or status information to users who could not see them before.
- **FR-009**: Assets with an undeterminable status MUST remain visible in a neutral color.

### Key Entities

- **Asset**: A geological asset with a geometry on the map and a workflow status.
- **Workflow status**: One of Draft, Review, Reviewed, Published; each has an associated map color.
- **Requested changes**: A state of an asset indicating that changes were requested ("Änderungen angefordert"), with its own map color.
- **Map layer**: A selectable way of coloring assets on the map, with an associated legend.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: 100% of assets shown on the map with the workflow status layer active are drawn in the color matching their status.
- **SC-002**: The legend contains exactly the five specified entries, each with the specified color, in every supported language.
- **SC-003**: Users can identify the status of an asset from the map in a single glance, without opening the asset.
- **SC-004**: Existing Geometrie and Freigabe layers show no visual or behavioral change after this feature.
- **SC-005**: Switching to the workflow status layer shows the colors without a noticeable delay compared to switching between the existing layers.

## Assumptions

- The workflow status layer covers the same assets as the existing map layers, and is offered only to users who can already see workflow status on assets.
- "Änderungen angefordert" is treated as its own legend entry that takes precedence over the underlying workflow status when changes are requested on an asset.
- The neutral color for an undeterminable status can reuse the Draft color or an existing neutral map color.
- Labels reuse the existing workflow status and "Änderungen angefordert" translations; the layer name "Status" follows the existing workflow naming.
- Only the five specified colors are in scope; no color customization is offered.
