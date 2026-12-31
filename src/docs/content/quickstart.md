---
title: "Quickstart"
description: "Build your first editable React data grid with typed columns, editors, application-owned data, clipboard paste, fill handles and undo/redo."
summary: "Render an editable, selectable table in a few minutes."
seoTitle: "React Data Grid Quickstart | Gigatable"
seoDescription: "Build your first editable React data grid with typed columns, editors, application-owned data, clipboard paste, fill handles and undo/redo."
section: "start"
sectionTitle: "Start"
keywords:
  ["setup", "example", "first table", "column definitions", "onCellsChange"]
audience: "consumer"
---

# Quickstart

Render a selectable, editable grid with the built-in text and number editors.

## 1. Define Your Data and Columns

A column is editable when it declares an `editor`. Columns without one stay read-only.

```tsx
import { numberEditor, textEditor, type GigatableColumnDef } from "./gigatable";

type Person = {
  id: string;
  name: string;
  role: string;
  age: number | null;
};

const initialRows: Person[] = [
  { id: "1", name: "Ada", role: "Engineer", age: 36 },
  { id: "2", name: "Grace", role: "Researcher", age: 45 },
];

// Module scope: column and editor identities must be stable.
const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", size: 180, editor: textEditor() },
  { accessorKey: "role", header: "Role", size: 180, editor: textEditor() },
  { accessorKey: "age", header: "Age", size: 100, editor: numberEditor() },
];

const getRowId = (row: Person) => row.id;
```

## 2. Own the Data and Render the Grid

Your component holds the rows. The grid reports every write through `onCellsChange`, and `applyCellChanges` writes the batch into your array.

```tsx
import { useCallback, useState } from "react";
import { applyCellChanges, useGigatable, type CellChange } from "./gigatable";

export function PeopleGrid() {
  const [data, setData] = useState(initialRows);
  const onCellsChange = useCallback((changes: CellChange<Person>[]) => {
    setData((rows) => applyCellChanges(rows, changes));
  }, []);

  const table = useGigatable({
    columns,
    data,
    getRowId,
    onCellsChange,
  });

  return (
    <table.AppTable>
      <table.Grid aria-label="People" maxHeight="70vh" />
    </table.AppTable>
  );
}
```

Always pass `getRowId`. Selection, history and change batches identify rows by id, so they survive sorting, reordering and refetching.

> [!NOTE]
> Without `onCellsChange` the grid still opens editors, but nothing is stored: the grid never changes `data` itself.

## What to Try

1. Click a cell and navigate with the Arrow keys.
2. Press Enter, F2 or double-click to edit; or just start typing.
3. Drag across cells, or hold Shift with the Arrow keys, to select a range.
4. Copy a range with Ctrl/Cmd+C and paste it into a spreadsheet.
5. Press Ctrl/Cmd+Z to undo an edit.

## 3. Turn On More Spreadsheet Behavior

Paste, clearing, fill and resizing are table options:

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  enableCellPaste: true,
  enableCellClear: true,
  cellFillMode: "both",
  enableColumnResizing: true,
  columnResizeMode: "onChange",
});
```

| Option                 | Adds                                                        |
| ---------------------- | ----------------------------------------------------------- |
| `enableCellPaste`      | Ctrl/Cmd+V and the context menu's Paste                     |
| `enableCellClear`      | Delete/Backspace clear the selection; cut also clears       |
| `cellFillMode`         | The fill handle, dragging vertically, horizontally, or both |
| `enableColumnResizing` | Resize handles on the header                                |

Undo and redo are on by default with a depth of 30; set `gridHistoryLimit: 0` to turn them off.

## Next Steps

Continue with [Columns & Editing](/docs/columns-editing/) to parse and validate values per column, or review the [useGigatable reference](/docs/use-gigatable-api/) for every option. Coming from the 1.x API? See [Migrating from 1.x](/docs/migrating-from-v1/).
