---
title: "useGigatable"
description: "Reference useGigatable options and defaults, the selector and table.state, grid state slices, and every Gigatable table API for selection, editing, clipboard, fill and history."
summary: "Reference hook options, the selector, state slices, and table APIs."
seoTitle: "useGigatable Hook API | React Data Grid Docs"
seoDescription: "Reference useGigatable options and defaults, the selector and table.state, grid state slices, and every Gigatable table API for selection, editing, clipboard, fill and history."
section: "reference"
sectionTitle: "Reference"
keywords:
  ["hook", "api", "options", "selector", "onCellsChange", "table api", "undo"]
audience: "consumer"
---

# useGigatable

`useGigatable(options, selector?)` creates a TanStack Table v9 instance that carries Gigatable's features and returns it. The table does not own your rows: every write reaches you through `onCellsChange`.

```tsx
import { useCallback, useState } from "react";
import { applyCellChanges, useGigatable, type CellChange } from "./gigatable";

const getRowId = (row: Person) => row.id;

export function People({ initialRows }: { initialRows: Person[] }) {
  const [data, setData] = useState(initialRows);
  const onCellsChange = useCallback((changes: CellChange<Person>[]) => {
    setData((rows) => applyCellChanges(rows, changes));
  }, []);

  const table = useGigatable({ columns, data, getRowId, onCellsChange });

  return (
    <table.AppTable>
      <table.Grid aria-label="People" />
    </table.AppTable>
  );
}
```

## Signature

```ts
function useGigatable<TData, TSelected = null>(
  options: Omit<TableOptions<GigatableFeatures, TData>, "features">,
  selector?: (state: TableState<GigatableFeatures>) => TSelected,
): GigatableInstance<TData, TSelected>;
```

`options` are TanStack Table options without `features` (Gigatable supplies them) plus the grid options below. The return value is the table with `AppTable`, `Grid`, `Subscribe` and `state` attached. See the [Grid API](/docs/gigatable-api/) for the components.

## Required in Practice

| Option          | Type                          | Why                                                                                               |
| --------------- | ----------------------------- | ------------------------------------------------------------------------------------------------- |
| `columns`       | `GigatableColumnDef<TData>[]` | Column definitions. Keep the array identity stable                                                |
| `data`          | `TData[]`                     | Your rows. The table never changes them                                                           |
| `getRowId`      | `(row: TData) => string`      | Selection, history and change batches identify rows by id, so they survive sorting and refetching |
| `onCellsChange` | `(changes, info) => void`     | Without it, edits have nowhere to go                                                              |

## Grid Options

| Option               | Type                                                           | Default          | Description                                                                  |
| -------------------- | -------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------- |
| `onCellsChange`      | `(changes: CellChange<TData>[], info: CellChangeInfo) => void` | —                | Receives every edit, paste, fill, clear, undo and redo as one batch          |
| `gridSelectionMode`  | `"range" \| "column" \| "cell"`                                | `"range"`        | Any rectangle, ranges inside the anchor's column, or one cell at a time      |
| `enableCellPaste`    | `boolean`                                                      | `false`          | Ctrl/Cmd+V and the context menu's Paste write cells                          |
| `enableCellClear`    | `boolean`                                                      | `false`          | Delete and Backspace clear the selection; cut also clears                    |
| `cellPasteMode`      | `"column-aware" \| "sequential"`                               | `"column-aware"` | Whether the grid's own last copy pastes back into the columns it came from   |
| `cellFillMode`       | `"none" \| "vertical" \| "horizontal" \| "both"`               | `"none"`         | Shows the fill handle and sets the directions it drags in                    |
| `gridHistoryLimit`   | `number`                                                       | `30`             | Undo depth in batches. `0` turns undo and redo off                           |
| `autoEditOnNavigate` | `boolean`                                                      | `false`          | An edit committed with Enter or Tab opens the editor of the cell it lands on |
| `flashWrittenCells`  | `boolean`                                                      | `true`           | Tint cells written by a paste or fill until the selection moves              |

`info.source` is `"edit"`, `"paste"`, `"fill"`, `"clear"`, `"undo"` or `"redo"`. Copying is always available; only writing needs an option.

### TanStack options you will use

Everything else is plain TanStack Table v9 and passes through unchanged.

| Option                                     | Notes                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `defaultColumn`                            | `{ editor: textEditor() }` makes every column editable                                                                    |
| `enableColumnResizing`, `columnResizeMode` | Resize handles appear only with `enableColumnResizing: true`. Use `"onChange"` for live resizing                          |
| `initialState`, `state`, `on<Slice>Change` | Control any slice, including the grid slices below                                                                        |
| `manualSorting`, `manualFiltering`         | Client sorting and filtering run as soon as `sorting` or `columnFilters` state is set; pass these when the server does it |
| `initialState.columnPinning`               | `{ start: [...], end: [...] }`                                                                                            |

Two cell-selection defaults are changed by Gigatable: `enableMultiCellRangeSelection` is `false` (one rectangle at a time) and `autoResetCellSelection` is `false` (the selection survives new `data`).

## Selector and `table.state`

The component that calls `useGigatable` does not re-render when table state changes. Selection moves on every key press, and only the rows it touches should render. Pass a `selector` to opt in to exactly the state the component draws; its result is `table.state`.

```tsx
const table = useGigatable(
  { columns, data, getRowId, onCellsChange },
  (state) => ({
    canUndo: state.gridHistory.past.length > 0,
    canRedo: state.gridHistory.future.length > 0,
  }),
);

<button disabled={!table.state.canUndo} onClick={() => table.undoCellChanges()}>
  Undo
</button>;
```

Return primitives or a flat object of primitives. Do not select `cellSelection` or `gridFocus` in a large component; read them where they are drawn with `table.Subscribe` or `useSelector`. See [Hooks & Helpers](/docs/hooks-context-api/).

## State Slices

Gigatable adds these slices to the table state. Each has an `on<Slice>Change` option and an atom at `table.atoms.<slice>`.

| Slice           | Type                       | Holds                                               |
| --------------- | -------------------------- | --------------------------------------------------- |
| `cellSelection` | `CellSelectionState`       | TanStack's cell ranges. Gigatable keeps exactly one |
| `gridFocus`     | internal                   | Pending focus and scroll requests                   |
| `gridEditing`   | `GridEditingState \| null` | The open edit session                               |
| `gridFlash`     | internal                   | Cells tinted after a paste or fill                  |
| `gridFill`      | internal                   | The fill drag in progress                           |
| `gridHistory`   | `GridHistoryState`         | `{ past, future }` batches of recorded changes      |

## Table APIs

All methods are on the table returned by the hook, and on the table from `useGigatableContext()`.

### Selection and navigation

| Method                                    | Returns                       | Description                                                                       |
| ----------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| `getActiveCell()`                         | `GridCellCoordinates \| null` | The anchor of the range: the cell that has focus and receives typing and paste    |
| `getActiveCellBounds()`                   | `GridBounds \| null`          | Display-index bounds of the active range                                          |
| `getIsCellInActiveRange(rowId, columnId)` | `boolean`                     | Whether a cell is inside the active range                                         |
| `selectGridCell(rowId, columnId)`         | `void`                        | Selects one cell, scrolls it into view and focuses it                             |
| `extendCellSelectionTo(rowId, columnId)`  | `void`                        | Moves the range's focus corner, keeping the anchor                                |
| `moveActiveCell(direction, options?)`     | `boolean`                     | Moves, or with `extend` grows, the selection. `false` when there is nowhere to go |
| `moveActiveCellByRows(count)`             | `void`                        | Moves by rows, clamped. Page Up and Page Down                                     |
| `moveActiveCellToEdge(edge, jump)`        | `void`                        | `"start"` or `"end"` of the row; with `jump`, of the grid                         |
| `collapseCellSelection()`                 | `boolean`                     | Collapses a range onto the active cell. `false` when it was one cell              |
| `requestGridFocus(target?, options?)`     | `void`                        | Focuses the active cell; with a target, scrolls that cell into view first         |
| `releaseGridFocus()`                      | `void`                        | Lets a pending focus request scroll without taking focus                          |
| `getGridColumns()`                        | `GigatableColumn<TData>[]`    | Visible leaf columns in render order: start-pinned, centre, end-pinned            |
| `getGridRowIndexes()`                     | `ReadonlyMap<string, number>` | Row id to display index                                                           |
| `getGridColumnIndexes()`                  | `ReadonlyMap<string, number>` | Column id to display index                                                        |

`direction` is `"up" | "down" | "left" | "right"`. `GridMoveOptions` is `{ extend?: boolean; jump?: boolean; wrap?: boolean }`: `extend` is Shift, `jump` is Ctrl/Cmd, and `wrap` continues on the next or previous row at the end of a row, as Tab does. `requestGridFocus` takes `target?: GridCellCoordinates | null` and `options?: { openEditor?: boolean }`.

TanStack's own cell-selection APIs are available too, including `selectAllCells()`, `selectCellRange(range)`, `setCellSelection(ranges)` and `resetCellSelection()`.

### Editing

| Method                                                | Returns                    | Description                                                                                |
| ----------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------ |
| `startCellEditing(rowId, columnId, trigger?, start?)` | `boolean`                  | Opens the cell's editor. `false` when the cell cannot be edited or has a `"value"` editor  |
| `getEditingCell()`                                    | `GridEditingState \| null` | The open session                                                                           |
| `writeCells(writes, source)`                          | `CellChange<TData>[]`      | Writes editable cells whose value changes, records them for undo and calls `onCellsChange` |
| `commitCellEdit(session, value, move?)`               | `void`                     | Writes the value and ends that session. Editors call it through `props.commit`             |
| `finishCellEdit(session, move?)`                      | `void`                     | Ends a session whose editor saved by itself. `props.close`                                 |
| `cancelCellEdit(session)`                             | `void`                     | Ends a session without saving. `props.cancel`                                              |
| `tabActiveCell(backwards)`                            | `void`                     | Tab or Shift+Tab: moves across the row and wraps                                           |
| `autoEditActiveCell()`                                | `void`                     | Opens the active cell's editor unless its column sets `opensOnNavigate` to `false`         |
| `endGridEditStreak()`                                 | `void`                     | Ends an auto-edit streak                                                                   |
| `replayCellChanges(changes, source)`                  | `boolean`                  | Re-emits recorded changes against the current rows. Used by undo and redo                  |
| `flashCells(bounds)`                                  | `void`                     | Tints a rectangle of cells until the selection moves                                       |

`trigger` defaults to `"api"`. `start` is `{ initialInput?: string | null; initialSelection?: GridTextRange | null }`. `writes` is an array of `{ rowId, columnId, value }`; writes to cells that are not editable, and writes that do not change the value, are dropped. Cells also expose `cell.getCanEdit()`.

```tsx
table.writeCells(
  [
    { rowId: "p1", columnId: "status", value: "done" },
    { rowId: "p2", columnId: "status", value: "done" },
  ],
  "edit",
);
```

### Clipboard and clearing

| Method                 | Returns               | Description                                                                            |
| ---------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| `copyCellSelection()`  | `string \| null`      | TSV of the active range, remembered for column-aware paste. `null` without a selection |
| `pasteCellText(text)`  | `CellChange<TData>[]` | Pastes TSV from the active cell. Returns `[]` unless `enableCellPaste` is on           |
| `clearCellSelection()` | `CellChange<TData>[]` | Clears every editable cell in the range. Returns `[]` unless `enableCellClear` is on   |

A pasted block smaller than the selection repeats to fill it. After a paste the written block is selected.

### Fill

| Method                                  | Returns   | Description                                                                                  |
| --------------------------------------- | --------- | -------------------------------------------------------------------------------------------- |
| `startCellFill()`                       | `boolean` | Starts a drag from the active range. `false` when fill is off or the column cannot be filled |
| `updateCellFill(rowIndex, columnIndex)` | `void`    | Tracks the cell under the pointer, in display indexes                                        |
| `endCellFill()`                         | `void`    | Writes the fill and selects what it covered                                                  |
| `getCanFillColumn(columnId)`            | `boolean` | Editable and not `enableCellFill: false`                                                     |
| `getCellFillValue()`                    | `unknown` | The value the current drag would write                                                       |

The grid drives these from the fill handle. They are public for custom pointer handling.

### History

| Method                       | Returns   | Description                                                              |
| ---------------------------- | --------- | ------------------------------------------------------------------------ |
| `undoCellChanges()`          | `void`    | Replays the inverse of the last batch through `onCellsChange` (`"undo"`) |
| `redoCellChanges()`          | `void`    | Re-applies the last undone batch (`"redo"`)                              |
| `getCanUndoCellChanges()`    | `boolean` | Whether there is a batch to undo                                         |
| `getCanRedoCellChanges()`    | `boolean` | Whether there is a batch to redo                                         |
| `clearCellHistory()`         | `void`    | Forgets every undo and redo step. Call it after replacing the data       |
| `recordCellChanges(changes)` | `void`    | Adds a batch to history. `writeCells` calls it                           |

History keeps row ids and values, not row objects. A batch whose rows are gone, or whose cells changed since, is skipped instead of overwriting newer data. The `getCan…` methods are snapshots; for a reactive button use the `selector` as above.

## Related Exports

| Export                                 | Description                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `createGigatableColumnHelper<TData>()` | TanStack column helper typed with Gigatable's features and column options       |
| `useGigatableContext<TData>()`         | The table from the nearest `<table.AppTable>`                                   |
| `gigatableFeatures`                    | The feature set, for typing or for building a table with TanStack APIs directly |
| `GigatableInstance<TData, TSelected>`  | The hook's return type                                                          |

```tsx
import { createGigatableColumnHelper, textEditor } from "./gigatable";

const helper = createGigatableColumnHelper<Person>();

const columns = helper.columns([
  helper.accessor("name", { header: "Name", editor: textEditor() }),
  helper.accessor("email", { header: "Email", editor: textEditor() }),
]);
```

Coming from 1.x, where the hook returned `{ table, paste, undo, … }` and owned the data? See [Migrating from v1](/docs/migrating-from-v1/).
