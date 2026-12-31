---
title: "History & Clearing"
description: "Undo and redo edits, paste, fill and clearing with gridHistoryLimit and the table's history APIs, and customize cleared values by column."
summary: "Use undo/redo and customize Delete or Backspace values."
seoTitle: "Undo, Redo and Cell Clearing | Gigatable"
seoDescription: "Undo and redo edits, paste, fill and clearing with gridHistoryLimit and the table's history APIs, and customize cleared values by column."
section: "guides"
sectionTitle: "Guides"
keywords:
  [
    "history",
    "undo",
    "redo",
    "clear",
    "delete",
    "backspace",
    "gridHistoryLimit",
  ]
audience: "consumer"
---

# History & Clearing

History records every write made through the grid: edits, paste, fill, and clearing. One edit, paste, fill or clear is one undo step.

## Undo and Redo

History is on by default with a depth of 30 steps. Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  gridHistoryLimit: 50,
});
```

`gridHistoryLimit: 0` turns undo and redo off, including the shortcuts.

Undo and redo do not restore a snapshot. They replay the recorded changes through `onCellsChange` with `info.source` set to `"undo"` or `"redo"`, so the same handler that applies and saves an edit applies and saves its undo.

## Undo and Redo Buttons

The component that calls `useGigatable` does not re-render on table state changes unless you pass a `selector`. Select the two flags a toolbar needs; they are exposed as `table.state`:

```tsx
const table = useGigatable(
  { columns, data, getRowId, onCellsChange },
  (state) => ({
    canUndo: state.gridHistory.past.length > 0,
    canRedo: state.gridHistory.future.length > 0,
  }),
);

return (
  <>
    <button
      type="button"
      disabled={!table.state.canUndo}
      onClick={() => table.undoCellChanges()}
    >
      Undo
    </button>
    <button
      type="button"
      disabled={!table.state.canRedo}
      onClick={() => table.redoCellChanges()}
    >
      Redo
    </button>
    <table.AppTable>
      <table.Grid aria-label="Rows" />
    </table.AppTable>
  </>
);
```

## History APIs

| API                             | Purpose                                        |
| ------------------------------- | ---------------------------------------------- |
| `table.undoCellChanges()`       | Undo the last step                             |
| `table.redoCellChanges()`       | Redo the last undone step                      |
| `table.getCanUndoCellChanges()` | Whether there is a step to undo (not reactive) |
| `table.getCanRedoCellChanges()` | Whether there is a step to redo (not reactive) |
| `table.clearCellHistory()`      | Forget every undo and redo step                |

The getters read the current value, for event handlers. For rendering, use the `selector` as above.

## History and Your Data

History stores change batches (row ids, column ids and values), not copies of the data. That has three consequences:

- Passing a new `data` array, for example after a refetch, keeps the history.
- A step is replayed only onto cells that still hold the value it starts from. A step whose rows are gone, or whose cells were changed outside the grid since, is dropped instead of overwriting newer data.
- Only writes made through the grid are recorded. Changes you make to `data` directly are not undoable.

After replacing the data with a different dataset, clear the history so undo cannot reach into the old one:

```tsx
const load = (rows: Row[]) => {
  setData(rows);
  table.clearCellHistory();
};
```

## Clear Selected Cells

With `enableCellClear: true`, Delete or Backspace clears the editable cells in the selection, and cut (Ctrl/Cmd+X) clears after copying. A multi-cell clear is one batch with `info.source === "clear"` and one undo step.

The default cleared value is `null`. Override it per column:

```tsx
{
  accessorKey: "note",
  header: "Note",
  editor: textEditor(),
  getClearedValue: () => "",
}
```

The resolver receives the row, so the value can depend on other fields.

## Programmatic Clearing

`table.clearCellSelection()` clears the active range, as Delete does, and returns the changes. Like the key, it does nothing unless `enableCellClear` is set. To clear specific cells, write them:

```tsx
table.writeCells(
  [
    { rowId: "row-1", columnId: "name", value: "" },
    { rowId: "row-1", columnId: "score", value: null },
  ],
  "clear",
);
```

`writeCells` drops writes to cells that cannot be edited and writes that would not change the value, records the rest for undo, and hands them to `onCellsChange` with the source you pass.

> [!NOTE]
> `clearCellHistory` forgets undo steps and leaves the data alone. `clearCellSelection` changes cell values.
