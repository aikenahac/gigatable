---
title: "Architecture"
description: "Follow state, rendering, and virtualization data flow. Architecture and contribution guidance for Gigatable’s React data grid source."
summary: "Follow state, rendering, and virtualization data flow. Architecture and contribution guidance for Gigatable’s React data grid source."
seoTitle: "Architecture | Gigatable Contributor Docs"
seoDescription: "Follow state, rendering, and virtualization data flow. Architecture and contribution guidance for Gigatable’s React data grid source."
section: "contributing"
sectionTitle: "Contributing"
keywords:
  ["architecture", "data flow", "virtualizer", "table features", "atoms"]
audience: "contributor"
---

# Architecture

Gigatable is a set of TanStack Table v9 features plus one table component. The features hold all interaction state in the table's atom store and expose table APIs. The grid component renders the table and translates DOM events into calls to those APIs. The application owns the rows.

## Data flow

```mermaid
graph TD
  Input["Key, pointer or clipboard event"] --> Handler["Grid handler in gigatable-grid.tsx"]
  Handler --> API["Feature table API, e.g. moveActiveCell or pasteCellText"]
  API --> Atoms["State atoms: cellSelection, gridFocus, gridEditing, gridFill, gridFlash, gridHistory"]
  Atoms --> Derived["Row interaction atom (row-state.ts)"]
  Derived --> RowState["computeRowState per row, shallow compared"]
  RowState --> Row["Memoized GigatableGridRow"]
  Row --> Cell["Memoized GigatableGridCell"]
  API --> Write["table.writeCells"]
  Write --> Record["recordCellChanges into gridHistory"]
  Write --> Callback["onCellsChange(changes, info)"]
  Callback --> AppData["App data, applyCellChanges"]
  AppData --> Options["New data option"]
  Options --> RowModel["TanStack row model"]
  RowModel --> Row
```

There are two loops.

**Interaction state.** A handler calls a table API. The API writes a state slice through the feature's `on<Slice>Change` option, which defaults to TanStack's `makeStateUpdater`. Rows subscribe to a derived atom of the four slices they draw from and re-render only when their own computed slice changes.

**Data.** `table.writeCells(writes, source)` drops writes to cells that are not editable or whose value would not change, records the remaining changes for undo, and calls `onCellsChange(changes, { source })`. The table never mutates `data`. The application returns new rows, typically with `applyCellChanges(rows, changes)`, which copies only the rows it writes. Untouched rows keep their identity, so their memoized row components skip rendering.

## Modules

```mermaid
graph TD
  Barrel["index.ts"] --> Kit["gigatable-kit.ts"]
  Barrel --> Editors["gigatable-editors.tsx"]
  Barrel --> Theme["theme/"]
  Kit --> FeatureSet["gigatable-features.ts"]
  Kit --> Grid["grid/gigatable-grid.tsx"]
  FeatureSet --> Stock["TanStack stock features"]
  FeatureSet --> Features["features/ navigation, editing, clipboard, fill, history"]
  Features --> Shared["features/grid-shared.ts"]
  Features --> Tsv["tsv.ts"]
  Grid --> Body["grid/gigatable-body.tsx"]
  Body --> Row["grid/gigatable-row.tsx"]
  Row --> Cell["grid/gigatable-cell.tsx"]
  Row --> RowState["grid/row-state.ts"]
  Cell --> Editors
  Grid --> Hooks["grid/grid-hooks.ts and grid/grid-dom.ts"]
  Body --> Hooks
  Grid --> Theme
  Grid --> Menu["gigatable-context-menu.tsx"]
  Cells["cells/ (optional kit)"] --> Barrel
```

Dependencies point one way. Features know nothing about React or the DOM. The grid imports features only for types and a few constants and helpers, and otherwise talks to them through the table instance. The optional `cells/` kit imports from the public barrel like any consumer.

## The kit

`gigatable-kit.ts` calls `createTableHook` once at module scope:

```ts
const {
  useAppTable,
  createAppColumnHelper: createGigatableColumnHelper,
  useTableContext: useGigatableContext,
} = createTableHook({
  features: gigatableFeatures,
  tableComponents: { Grid: GigatableGrid },
  tableContext: GigatableTableContext,
});
```

`useGigatable(options, selector?)` is `useAppTable` with one change: the default selector returns `null`. The calling component therefore does not re-render on table state changes unless it passes a selector, whose result is exposed as `table.state`.

`gigatableFeatures` is also module scope, because TanStack builds the table instance once and the features object must keep its identity. The grid features are registered in dependency order: navigation builds on `cellSelectionFeature`, editing on navigation, and clipboard, fill and history on editing.

## Features

Each feature follows the same shape:

| Hook                                               | Used for                                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `getInitialState`                                  | The slice's initial value, e.g. `gridHistory: { past: [], future: [] }`.                |
| `getDefaultTableOptions`                           | Defaults such as `gridSelectionMode: "range"` and the `on<Slice>Change` state updaters. |
| `constructTableAPIs`                               | Registers `table_*` functions with `assignTableAPIs`; they appear as `table.<name>`.    |
| `assignCellPrototype`                              | The editing feature adds `cell.getCanEdit()`.                                           |
| `initTableInstanceData` / `resetTableInstanceData` | Non-reactive instance fields such as `_gridEditSession` and `_gridCopyBuffer`.          |

Types are added by declaration merging into `TableState_FeatureMap`, `TableOptions_FeatureMap`, `ColumnDef_FeatureMap`, `Table_FeatureMap` and `Cell_FeatureMap`. That is why `GigatableColumnDef<TData>` accepts `editor`, `parseValue` and the other column options without a separate augmentation file.

Inside a feature, the table arrives typed with that feature's own generics. `asGridTable(table)` re-types it with the full Gigatable feature set so one feature can call another's APIs.

## Rendering

`GigatableGrid` reads the table from context and subscribes to layout state only: `columnOrder`, `columnPinning`, `columnVisibility` and `sorting`, shallow compared. Selection, editing, fill and flash never re-render the grid component itself.

`GigatableBody` creates one derived atom with `createRowInteractionAtom(table)`. It combines `cellSelection`, `gridEditing`, `gridFill` and `gridFlash`. Each row calls:

```ts
const state = useSelector(
  interaction,
  (source) =>
    computeRowState({
      table,
      state: source,
      fillMode,
      row,
      rowIndex,
      columns,
      isFallbackTabStop,
    }),
  { compare: shallow },
);
```

`computeRowState` returns a flat object of primitives (`activeColumnId`, `rangeMin`, `rangeMax`, `editingSession`, `fillMin`, …). A row that is not active, in range, edited, filled or flashed gets the shared frozen `IDLE_ROW_STATE`, so the shallow compare passes and the row does not render. Moving the selection one cell re-renders the row it left and the row it entered.

Rows and cells are wrapped in `memo` with explicit comparators. A row compares `row.id`, `row.original`, `rowIndex`, `columns`, `slotsKey` and its few layout props, and deliberately ignores `table`, whose React wrapper is new on every parent render. A cell compares its value, row object, column definition and each interaction flag. An edit rebuilds every row object in the row model, but only the edited row's `original` and the edited cell's value differ.

When you add visual state to a cell, add it to `RowInteractionState`, pass it as a prop, and add it to both comparators.

## Virtualization

Rows are always virtualized. `GigatableBody` calls `useVirtualizer` with `getRowVirtualizerOptions`: fixed row height, overscan of 5, scroll padding for the sticky header and footer, and a range extractor that keeps the active row mounted so it keeps DOM focus. Spacer `<tr>` elements stand in for rows outside the window. There is no `getItemKey`; rows are never measured, and a new key function per render would rebuild every measurement.

Unpinned columns are virtualized by `GigatableGrid` with `getCenterColumnVirtualizerOptions` unless `virtualizeColumns` is `false` or the header has groups. Pinned columns always render. The grid turns the virtual items into `ColumnSlot`s: real columns with their display index, and spacers. Only the header's spacer cells carry a width, because the table is `table-fixed`.

Both virtualizers set `useFlushSync: false`, so a scroll paints before the newly visible row mounts, and both measure the scroll area without its scrollbars.

The virtualizers are created in the components that render their items rather than inside a custom hook. `grid-hooks.ts` only builds their options.

## Column sizing

`useColumnSizeVars` writes each column's width and pinned offset as CSS variables on the `<table>` element (`--gt-col-<id>-size`, `--gt-col-<id>-start`, `--gt-col-<id>-after`) from a subscription to the `columnSizing` atom. Header and body cells read them through `sizeVar(columnId)`. A resize drag changes variables and re-renders no row.

While no width is set in the sizing state and `stretchColumns` is on, columns narrower than the scroll area are scaled up to fill it. Once any column is sized by hand, widths are drawn exactly as stored.

`useMeasureColumnsOnResize` re-measures the column virtualizer from the same atom.

## Focus

Features never touch the DOM. They express intent through the `gridFocus` slice: `requestGridFocus(target?, { openEditor? })` bumps a `token`. `useGridFocusRequests` runs once per token: it scrolls the requested cell into view through both virtualizers, focuses `td[data-active]` unless an editor is open or focus was released to an element outside the grid, and opens the cell's editor when the request asked for it. A re-render or a data refresh never moves focus.

See [Interaction Internals](/docs/contributor-interactions/) for how each interaction uses these pieces.
