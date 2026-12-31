# Spreadsheet Features

## Enable features with table options

Behavior is configured on `useGigatable`, not on the rendered component. Every write arrives in `onCellsChange`; there are no per-feature handlers to pass.

```tsx
const table = useGigatable(
  {
    columns,
    data,
    getRowId,
    onCellsChange,
    gridSelectionMode: "range",
    enableCellPaste: true,
    enableCellClear: true,
    cellFillMode: "both",
    gridHistoryLimit: 50,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
  },
  (state) => ({
    canUndo: state.gridHistory.past.length > 0,
    canRedo: state.gridHistory.future.length > 0,
  }),
);

return (
  <table.AppTable>
    <table.Grid aria-label="Orders" />
  </table.AppTable>
);
```

| Behavior                         | Option                                   | Default          |
| -------------------------------- | ---------------------------------------- | ---------------- |
| Selection, navigation, copy      | always on; shape via `gridSelectionMode` | `"range"`        |
| Editing                          | column `editor`                          | none             |
| Paste                            | `enableCellPaste: true`                  | `false`          |
| Delete/Backspace clear, cut      | `enableCellClear: true`                  | `false`          |
| Fill handle                      | `cellFillMode`                           | `"none"`         |
| Undo/redo                        | `gridHistoryLimit`                       | `30` (`0` = off) |
| Resize handles                   | `enableColumnResizing: true`             | off              |
| Flash written cells              | `flashWrittenCells`                      | `true`           |
| Open next editor after Enter/Tab | `autoEditOnNavigate`                     | `false`          |

Paste, fill, and clear only write editable cells: the column has an `editor` and `canEditCell(row)` is not false. Read-only cells inside a range are skipped.

## Selection

- `gridSelectionMode`: `"range"` (rectangles), `"column"` (ranges inside one column), or `"cell"` (one cell).
- Click selects a cell. Drag, Shift+click, or Shift+Arrow extends the range.
- Arrow keys move; Ctrl/Cmd+Arrow jumps to the edge; Home/End go to the row's start/end (with Ctrl/Cmd also the first/last row); PageUp/PageDown move a page; Tab/Shift+Tab go to the next/previous cell.
- Ctrl/Cmd+A selects everything; Escape collapses the range.
- Programmatic: `table.getActiveCell()`, `table.getActiveCellBounds()`, `table.selectGridCell(rowId, columnId)`, `table.extendCellSelectionTo(rowId, columnId)`, `table.moveActiveCell("down", { extend, jump })`, `table.requestGridFocus({ rowId, columnId })` (scrolls to the cell and focuses it, also for virtualized rows).

## Clipboard

Copy (Ctrl/Cmd+C or the right-click menu) serializes the active range as TSV, compatible with Excel and Google Sheets, using each column's `formatCopyValue`. Copy works without any option.

Paste needs `enableCellPaste: true`. It starts at the active cell, repeats a smaller block to fill a larger selection, runs each value through the column's `parseValue`, skips non-editable cells and rejected values, and delivers one batch with `info.source === "paste"`.

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Order>[], info: CellChangeInfo) => {
    setData((rows) => applyCellChanges(rows, changes));
    if (info.source === "paste") {
      notify(`Pasted ${changes.length} cells`);
    }
  },
  [],
);
```

- `cellPasteMode: "column-aware"` (default) pastes the grid's own copy back into the columns it came from; `"sequential"` always maps pasted columns onto the columns right of the active cell.
- Cut (Ctrl/Cmd+X) copies, and clears when `enableCellClear` is on.
- The context menu's Paste reads the clipboard through the browser API; pass `onClipboardError` to `<table.Grid>` to handle a blocked read. Ctrl/Cmd+V keeps working either way.
- Programmatic: `table.copyCellSelection()` returns TSV or `null`; `table.pasteCellText(tsv)` and `table.clearCellSelection()` return the applied `CellChange[]`. `parseTsv` and `serializeTsv` are exported.

## Fill and clearing

`cellFillMode` is `"none"`, `"vertical"`, `"horizontal"`, or `"both"`. Any value but `"none"` shows the fill handle at the range's corner. Fill copies the source value; it does not infer numeric or date series. The batch has `info.source === "fill"`.

Set `enableCellFill: false` on an editable column to exclude it. Set `formatFillPreview` when the stored value needs display formatting in the drag preview.

With `enableCellClear: true`, Delete or Backspace writes each editable selected cell's `getClearedValue(row)` (default `null`) as one batch with `info.source === "clear"`. Set `getClearedValue` on columns whose type does not allow `null`.

## History

Each edit, paste, fill, or clear is one undo step. History stores ids and values, and replays through `onCellsChange` with `info.source` `"undo"` or `"redo"`, so the same reducer handles it. Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes.

- `gridHistoryLimit` sets the depth (default `30`); `0` turns undo/redo off.
- `table.undoCellChanges()`, `table.redoCellChanges()`, `table.getCanUndoCellChanges()`, `table.getCanRedoCellChanges()`, `table.clearCellHistory()`.
- For reactive toolbar buttons, select the flags as in the example above and read `table.state.canUndo`. Calling `table.getCanUndoCellChanges()` during render does not re-render the component.
- Call `table.clearCellHistory()` after replacing the data wholesale.

## Resizing

Set `enableColumnResizing: true`; add `columnResizeMode: "onChange"` for live resizing (widths are CSS variables, so a drag re-renders no body row). Double-clicking a handle resets the width. Persist widths with `initialState.columnSizing` plus a small component that reads `useSelector(table.atoms.columnSizing)`, or control `state.columnSizing` / `onColumnSizingChange`.

`<table.Grid stretchColumns>` (default `true`) grows columns to fill the grid until one is sized by hand.

## Pinning, sorting, filtering

These are plain TanStack Table v9 options and state.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  initialState: {
    columnPinning: { start: ["id", "name"], end: [] },
    sorting: [{ id: "name", desc: false }],
  },
});
```

- Pinning state is `{ start, end }`, not `{ left, right }`.
- Client-side sorting and filtering are built in and run once `sorting` or `columnFilters` state is set. Do not pass row-model factories. Toggle sorting from a `header` renderer with `column.getToggleSortingHandler()` and `column.getIsSorted()`.
- Pass `manualSorting: true` / `manualFiltering: true` when the server sorts or filters, and feed the resulting rows in as `data`.
- Changes stay correct under sorting and filtering because they carry `rowId` and the row's index in `data`.

## Keyboard and pointer checks

| Input                                 | Expected result                               |
| ------------------------------------- | --------------------------------------------- |
| Enter, F2, double-click               | Start editing                                 |
| Any printable key                     | Start editing with that character             |
| Enter / Tab in an editor              | Commit and move down / right (Shift reverses) |
| Escape                                | Cancel the edit, then collapse the range      |
| Alt/Option+click or drag              | Edit with the dragged text selected           |
| Alt/Option+ArrowDown                  | Open the cell's overlay editor                |
| Ctrl/Cmd+C / X / V                    | Copy, cut, paste TSV                          |
| Delete / Backspace                    | Clear editable selection (`enableCellClear`)  |
| Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Y     | Undo, redo                                    |
| Right-click                           | Copy / Paste menu                             |
| Drag the square at the range's corner | Fill                                          |
| Drag / double-click a header edge     | Resize / reset width                          |
