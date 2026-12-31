---
title: "Internals Overview"
description: "Understand source ownership and package boundaries. Architecture and contribution guidance for Gigatable’s React data grid source."
summary: "Understand source ownership and package boundaries. Architecture and contribution guidance for Gigatable’s React data grid source."
seoTitle: "Internals Overview | Gigatable Contributor Docs"
seoDescription: "Understand source ownership and package boundaries. Architecture and contribution guidance for Gigatable’s React data grid source."
section: "contributing"
sectionTitle: "Contributing"
keywords: ["internals", "source", "architecture", "table features"]
audience: "contributor"
---

# Internals Overview

[View on DeepWiki](https://deepwiki.com/aikenahac/gigatable)

These contributor docs explain how the code in `src/gigatable` is written, where responsibilities live, and how the pieces cooperate. They describe the 2.x source, built on TanStack Table v9.

## Source of truth

`src/gigatable` is the canonical library source. The demo pages import from it directly, and the CLI package copies it into consumer projects as templates.

```mermaid
graph LR
  Demo["src/pages demo tables"] --> Source["src/gigatable"]
  Source --> PublicAPI["src/gigatable/index.ts"]
  Source --> Sync["gigatable/scripts/sync-templates.ts"]
  Sync --> Core["templates/gigatable"]
  Sync --> Cells["templates/cells"]
  Core --> Init["npx gigatable init"]
  Cells --> Add["npx gigatable add cells"]
  Init --> UserApp["consumer project"]
  Add --> UserApp
```

When you change grid behavior, start in `src/gigatable`. When you change how the installer works, start in `gigatable/src`. When you change the docs site, start in `src/docs`, `src/pages`, or `src/site`.

## Public surface

The barrel in `src/gigatable/index.ts` is the whole consumer API:

| Export                                                                                         | Owner                                                                       | Purpose                                                                                                             |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `useGigatable`, `applyCellChanges`, `createGigatableColumnHelper`, `useGigatableContext`       | `gigatable-kit.ts`                                                          | Creates the table, applies change batches to the app's rows, and exposes the kit's column helper and table context. |
| `gigatableFeatures`                                                                            | `gigatable-features.ts`                                                     | The feature set every Gigatable is built with.                                                                      |
| `textEditor`, `numberEditor`, `overlayEditor`, `handleEditorKeyDown`, `gridCellInputClassName` | `gigatable-editors.tsx`                                                     | Built-in editors and the helpers custom editors share.                                                              |
| `useGigatableCellActions`                                                                      | `use-gigatable-cell-actions.ts`                                             | Lets a display cell start its edit or write a value.                                                                |
| `parseTsv`, `serializeTsv`                                                                     | `tsv.ts`                                                                    | The clipboard text format.                                                                                          |
| `isEditableElement`                                                                            | `grid/grid-dom.ts`                                                          | The test the grid uses to leave inputs alone.                                                                       |
| `themes`                                                                                       | `theme/presets.ts`                                                          | Built-in visual presets.                                                                                            |
| Types                                                                                          | `features/`, `gigatable-features.ts`, `gigatable-kit.ts`, `grid/`, `theme/` | `CellChange`, `GridEditor`, `GigatableColumnDef`, `GigatableGridProps`, `GigatableTheme` and the rest.              |

The grid component is not exported by name. It is registered as a table component of the kit, so consumers render it as `<table.Grid />` inside `<table.AppTable>`.

Keep the barrel stable unless you intend to change the consumer API. `src/gigatable/USAGE.md` is the consumer reference and is copied into every installation, so update it in the same change.

## Runtime model

Gigatable has three layers:

| Layer    | Code                                        | Responsibility                                                                                                                                                |
| -------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Features | `features/*.ts`                             | TanStack Table features that add state slices, options, column options and table APIs for navigation, editing, clipboard, fill and history. No React, no DOM. |
| Kit      | `gigatable-kit.ts`, `gigatable-features.ts` | `createTableHook` with the feature set and the `Grid` table component.                                                                                        |
| Grid     | `grid/*`                                    | Renders the table, virtualizes rows and columns, and turns keyboard, pointer and clipboard events into calls to the features' table APIs.                     |

The table never changes `data`. Every edit, paste, fill, clear, undo and redo goes through `table.writeCells` or `table.replayCellChanges` and reaches the application as one batch through `onCellsChange`. The application applies it, usually with `applyCellChanges`, and passes the new rows back in. See [Architecture](/docs/contributor-architecture/).

## Contributor mindset

Before changing behavior, identify which layer owns it:

| Change                                                    | First files to inspect                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Which cells a key, paste or fill writes, or what value    | The matching `features/grid-*-feature.ts`.                                                        |
| Which key or pointer gesture triggers an action           | `grid/gigatable-grid.tsx` (`handleKeyDown`, `bodyHandlers`).                                      |
| A cell looks selected, edited, filled or flashed wrongly  | `grid/row-state.ts`, then `grid/gigatable-row.tsx` and `grid/gigatable-cell.tsx`.                 |
| Focus or scroll-into-view is wrong                        | `useGridFocusRequests` in `grid/grid-hooks.ts`, and `requestGridFocus` in the navigation feature. |
| Column widths, pinning offsets or stretching              | `useColumnSizeVars` in `grid/grid-hooks.ts`.                                                      |
| A column option or table option is missing from the types | The feature's `ColumnDef_*` / `TableOptions_*` interface and its `declare module` block.          |
| CLI install behavior                                      | `gigatable/src/commands/` and `gigatable/src/utils/`.                                             |

Prefer small, owner-aligned changes. The implementation depends on rows subscribing to a narrow slice of state and on explicit `memo` comparators, so a prop added to a row or cell without updating its comparator either never redraws or redraws on every key press.

## Constraints

- The root `tsconfig.json` uses `lib: ["dom", "dom.iterable", "es2018"]`. Library source avoids newer built-ins such as `.at()`, `Object.fromEntries` and `.toReversed()`; `features/grid-shared.ts` has a `last()` helper for that reason.
- The source does not assume React Compiler. Rows and cells are memoized by hand with explicit comparators.
- Feature logic is tested without React, through `src/gigatable/test/harness.ts`. Put new behavior where that harness can reach it: in a feature, not in a component.
