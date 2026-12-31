---
title: "File Map"
description: "Find the module responsible for each behavior. Architecture and contribution guidance for Gigatable’s React data grid source."
summary: "Find the module responsible for each behavior. Architecture and contribution guidance for Gigatable’s React data grid source."
seoTitle: "File Map | Gigatable Contributor Docs"
seoDescription: "Find the module responsible for each behavior. Architecture and contribution guidance for Gigatable’s React data grid source."
section: "contributing"
sectionTitle: "Contributing"
keywords: ["files", "modules", "ownership", "features", "grid"]
audience: "contributor"
---

# File Map

This page maps the code layout: what each file is responsible for and where to make common changes. The layout under `features/` and `grid/` follows TanStack Table's own conventions, one feature per file and one component per file.

## Layout

```
src/gigatable/
├── index.ts                      # Public barrel
├── gigatable-kit.ts              # createTableHook: useGigatable, applyCellChanges
├── gigatable-features.ts         # The feature set and the Gigatable* type aliases
├── gigatable-editors.tsx         # textEditor, numberEditor, overlayEditor, EditorHost
├── gigatable-context-menu.tsx    # Right-click Copy / Paste menu
├── use-gigatable-cell-actions.ts # Edit / write from inside a display cell
├── tsv.ts                        # parseTsv, serializeTsv
├── USAGE.md                      # Consumer cheatsheet, copied by the CLI
├── features/
│   ├── grid-shared.ts            # Shared types and helpers
│   ├── grid-navigation-feature.ts
│   ├── grid-editing-feature.ts
│   ├── grid-clipboard-feature.ts
│   ├── grid-fill-feature.ts
│   └── grid-history-feature.ts
├── grid/
│   ├── gigatable-grid.tsx        # <table.Grid />
│   ├── gigatable-body.tsx        # Virtualized <tbody>
│   ├── gigatable-row.tsx         # Memoized row
│   ├── gigatable-cell.tsx        # Memoized cell
│   ├── row-state.ts              # Per-row interaction slice
│   ├── grid-hooks.ts             # Virtualizer options, focus, sizing, drags
│   ├── grid-dom.ts               # DOM helpers and the grid's CSS
│   └── grid-contexts.tsx         # Table context and cell actions context
├── theme/
│   ├── types.ts
│   ├── presets.ts
│   ├── utils.ts
│   └── utils.test.ts
├── cells/                        # Optional kit, a separate CLI template
└── test/                         # Feature tests and their React-free harness
```

## Root files

| File                            | What it owns                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`                      | Every public export. Nothing else is part of the consumer API.                                                                                                                                                                                                                                                                                                                         |
| `gigatable-kit.ts`              | Calls TanStack's `createTableHook` with `gigatableFeatures`, the `Grid` table component and the shared table context. Exports `useGigatable` (which passes a select-nothing selector by default), `applyCellChanges`, `createGigatableColumnHelper`, `useGigatableContext` and the `GigatableInstance` type.                                                                           |
| `gigatable-features.ts`         | `gigatableFeatures`: TanStack's cell selection, filtering, ordering, pinning, sizing, resizing, visibility and sorting features, the client sorted and filtered row models, then the five grid features in dependency order. Also `GigatableColumnMeta` and the `GigatableTable`, `GigatableColumnDef`, `GigatableRow`, `GigatableCell`, `GigatableColumn`, `GigatableHeader` aliases. |
| `gigatable-editors.tsx`         | `textEditor`, `numberEditor`, `overlayEditor`, `handleEditorKeyDown`, `gridCellInputClassName`, and the internal `EditorHost` that renders a column's editor.                                                                                                                                                                                                                          |
| `gigatable-context-menu.tsx`    | The portalled Copy / Paste menu. It receives the resolved theme variables because a portal does not inherit them.                                                                                                                                                                                                                                                                      |
| `use-gigatable-cell-actions.ts` | `useGigatableCellActions()`: `edit()` and `write(value)` for the cell being rendered.                                                                                                                                                                                                                                                                                                  |
| `tsv.ts`                        | TSV serialization with quoting and formula escaping, and the parser for what Excel and Google Sheets write.                                                                                                                                                                                                                                                                            |

## `features/`

Each file is one TanStack `TableFeature`. It declares its state slice, table options, column options and table APIs as interfaces, merges them into `@tanstack/react-table` with a `declare module` block, and registers the APIs with `assignTableAPIs`.

| File                         | State                      | What it owns                                                                                                                                                                                                                                                              |
| ---------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grid-shared.ts`             | —                          | `CellChange`, `CellChangeInfo`, `CellChangeSource`, `GridCellWrite`, `RecordedCellChange`, `GridBounds`, `GridMove`, `GridEditor`, `GridEditorProps`, `GridEditTrigger`, `GridEditStart`, `GridTextRange`; helpers `asGridTable`, `findGridRow`, `getBoundsAxes`, `last`. |
| `grid-navigation-feature.ts` | `gridFocus`                | Selection mode, the active cell, display-index maps, keyboard moves, and the focus intent the grid acts on. Builds on TanStack's `cellSelectionFeature`.                                                                                                                  |
| `grid-editing-feature.ts`    | `gridEditing`, `gridFlash` | The single edit session, `writeCells`, `replayCellChanges`, `onCellsChange`, the auto-edit streak, and the written-cells flash.                                                                                                                                           |
| `grid-clipboard-feature.ts`  | —                          | `copyCellSelection`, `pasteCellText`, `clearCellSelection`, paste-repeat and column-aware paste.                                                                                                                                                                          |
| `grid-fill-feature.ts`       | `gridFill`                 | The fill drag: start, update, end, direction locking, target bounds and the fill value.                                                                                                                                                                                   |
| `grid-history-feature.ts`    | `gridHistory`              | `past` and `future` change batches, undo, redo, the history limit.                                                                                                                                                                                                        |

## `grid/`

| File                 | What it owns                                                                                                                                                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gigatable-grid.tsx` | The `GigatableGrid` component and `GigatableGridProps`. Header and footer rendering, column slots and the column virtualizer, the keyboard handler, the body's pointer handlers, copy / cut / paste handlers, the resize handle, the context menu. |
| `gigatable-body.tsx` | The row virtualizer, spacer rows, the empty state, the row interaction atom, and the focus-request effect.                                                                                                                                         |
| `gigatable-row.tsx`  | `GigatableGridRow`: subscribes to the row's interaction slice and renders its cells. Defines `ColumnSlot`, `SpacerCell` and `GigatableRowComponentProps`.                                                                                          |
| `gigatable-cell.tsx` | `GigatableGridCell`: the `<td>`, its data attributes and classes, the editor props, the fill preview, and the always-present fill handle.                                                                                                          |
| `row-state.ts`       | `RowInteractionState`, `IDLE_ROW_STATE`, `createRowInteractionAtom`, `computeRowState`.                                                                                                                                                            |
| `grid-hooks.ts`      | `getRowVirtualizerOptions`, `getCenterColumnVirtualizerOptions`, `useActiveRowIndex`, `useActiveColumnId`, `useMeasureColumnsOnResize`, `useColumnSizeVars`, `useGridFocusRequests`, `useReactAriaFocusRestore`, `usePointerDrag`.                 |
| `grid-dom.ts`        | `findCell`, `focusActiveCell`, `isEditableElement`, `edgeDelta`, `getPinnedStyle`, `getPinnedEdge`, `sizeVar`, `cssKey`, `startTextRangeDrag`, the selector constants, and `GRID_CSS`.                                                             |
| `grid-contexts.tsx`  | `GigatableTableContext` (from `createTableHookContexts`) and the `GridCellActionsContext` behind `useGigatableCellActions`.                                                                                                                        |

## `theme/`

| File            | What it owns                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `types.ts`      | `GigatableTheme`: tokens grouped by `header`, `row`, `cell`, `selection`, `paste` and `fill`.    |
| `presets.ts`    | `themes.light`, `themes.dark`, `themes.minimal`, `themes.giga`.                                  |
| `utils.ts`      | `resolveTheme`: merges a partial theme over the light preset and returns the `--gt-*` variables. |
| `utils.test.ts` | Guards the resolver's output.                                                                    |

## `cells/`

The optional cells kit. It is excluded from `npx gigatable init` and installed by `npx gigatable add cells`. It imports only from the core barrel (`../index`).

| File                                  | What it owns                                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `select-cell.tsx`                     | `selectEditor`, `parseSelectValue`.                                                                              |
| `date-cell.tsx`                       | `dateEditor`, `parseIsoDateValue`, and the calendar helpers `parseIsoDate`, `shiftIsoDate`, `buildCalendarDays`. |
| `number-cell.tsx`                     | `numberCellEditor`, `parseNumberCellValue`, `normalizeNumberCellValue`.                                          |
| `popover-cell.tsx`                    | `popoverEditor`, `CellTrigger`.                                                                                  |
| `dialog-cell.tsx`                     | `dialogEditor`.                                                                                                  |
| `badge-cell.tsx`, `progress-cell.tsx` | `BadgeCell`, `ProgressCell` display components.                                                                  |
| `overlay.ts`, `portal-theme.ts`       | `useCellOverlay` positioning and the theme variables copied onto portalled panels.                               |
| `types.ts`                            | `CellOption`, `CellTone`, `CellLabel`, `OverlayCellEditorProps`, `cellToneColors`, `resolveCellLabel`.           |
| `index.ts`                            | The kit's barrel.                                                                                                |
| `cells.test.tsx`                      | Tests for the display cells and pure helpers.                                                                    |

## `test/`

| File                   | What it covers                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `harness.ts`           | `createHarness()`: a table built with `constructTable` and TanStack Store bindings, wired like a component (`onCellsChange` → `applyCellChanges` → new `data`). No React, no DOM. |
| `navigation.test.ts`   | Selection, moves, jumps, selection modes, index maps.                                                                                                                             |
| `editing.test.ts`      | Edit sessions, `writeCells`, editability, value comparison.                                                                                                                       |
| `clipboard.test.ts`    | TSV, copy, paste, paste-repeat, batch parsers, clearing.                                                                                                                          |
| `fill-history.test.ts` | Fill directions and locking, undo, redo, limits, replay after a refetch.                                                                                                          |
| `kit.test.ts`          | `applyCellChanges` and `computeRowState`.                                                                                                                                         |

`test/` and every `*.test.ts(x)` file are left out of the CLI templates.

## Outside the library

| Area               | Path                                                                                                                                              | Change it when                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Demo tables        | `src/pages/standard-demo-table.tsx`, `support-demo-table.tsx`, `advanced-demo-table.tsx`, `src/pages/landing/live-preview.tsx`, `src/columns.tsx` | A demo or the landing preview needs a new option. These are also the working examples of the public API. |
| Docs site          | `src/docs/content/*.md`, `src/docs/docs-manifest.ts`, `src/docs/content/meta.json`                                                                | Documentation content, page order or metadata changes.                                                   |
| Site shell and SEO | `src/site`, `src/routes`, `src/comparisons`                                                                                                       | Routing, SEO metadata, comparison pages.                                                                 |
| CLI installer      | `gigatable/src/cli/index.ts`, `gigatable/src/commands/init.ts`, `gigatable/src/commands/add-cells.ts`, `gigatable/src/utils/`                     | Validation, prompts, copying, dependency installation.                                                   |
| Template sync      | `gigatable/scripts/sync-templates.ts`, `prepare.ts`, `deploy.ts`                                                                                  | What the templates contain, or the publish flow.                                                         |
| Agent skill        | `skills/gigatable/SKILL.md`, `skills/gigatable/references/`, `skills/gigatable/agents/`                                                           | The guidance coding agents receive.                                                                      |
| Skill packaging    | `scripts/skills/`                                                                                                                                 | Validation, installer generation, the release archive.                                                   |

The CLI never imports the React code. It copies prepared templates into the consumer's project. See [Theming & Distribution](/docs/contributor-theming-distribution/).
