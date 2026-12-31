# Usage

Your component owns the rows. `useGigatable` creates a TanStack Table v9 instance that carries the grid's features, and `<table.Grid />` draws it. Every edit, paste, fill, clear, undo and redo reaches you as one batch of `CellChange`s through `onCellsChange`; `applyCellChanges` writes that batch into your array.

## Minimal setup

```tsx
import { useCallback, useState } from "react";
import {
  applyCellChanges,
  numberEditor,
  textEditor,
  themes,
  useGigatable,
  type CellChange,
  type GigatableColumnDef,
} from "./gigatable";

type Person = { id: string; name: string; age: number | null };

// Module scope: column and editor identities must be stable.
const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", size: 200, editor: textEditor() },
  { accessorKey: "age", header: "Age", size: 100, editor: numberEditor() },
];

const getRowId = (row: Person) => row.id;

export function People({ initialRows }: { initialRows: Person[] }) {
  const [data, setData] = useState(initialRows);
  const onCellsChange = useCallback((changes: CellChange<Person>[]) => {
    setData((rows) => applyCellChanges(rows, changes));
  }, []);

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

  return (
    <table.AppTable>
      <table.Grid aria-label="People" theme={themes.light} maxHeight="70vh" />
    </table.AppTable>
  );
}
```

Always pass `getRowId`. Selection, history and change batches identify rows by id, so they survive sorting, reordering and refetching.

## Define columns

A column is editable when it declares an `editor`. The `cell` renderer stays a plain display; the editor exists only while the cell is edited.

```tsx
const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", editor: textEditor() },
  {
    accessorKey: "age",
    header: "Age",
    editor: numberEditor(),
    canEditCell: (row) => row.id !== "locked",
    parseValue: (text) => {
      if (text.trim() === "") return null;
      const age = Number(text);
      return Number.isInteger(age) && age >= 0 ? age : undefined;
    },
    getClearedValue: () => null,
  },
];
```

- `parseValue(text, row)` turns typed and pasted text into the stored value. Return `undefined` to reject it.
- `getClearedValue(row)` is what Delete and cut write. Default `null`.
- `enableCellFill: false` keeps a column out of fill.
- `defaultColumn: { editor: textEditor() }` on the table makes every column editable.

## Behaviour options

Behaviour is configured on the table, not on the grid component.

| Option               | Default          | Effect                                                        |
| -------------------- | ---------------- | ------------------------------------------------------------- |
| `gridSelectionMode`  | `"range"`        | `"range"`, `"column"` or `"cell"`                             |
| `enableCellPaste`    | `false`          | Ctrl/Cmd+V and the context menu's Paste write cells           |
| `enableCellClear`    | `false`          | Delete and Backspace clear the selection; cut also clears     |
| `cellPasteMode`      | `"column-aware"` | Or `"sequential"`                                             |
| `cellFillMode`       | `"none"`         | `"vertical"`, `"horizontal"` or `"both"` show the fill handle |
| `gridHistoryLimit`   | `30`             | Undo depth; `0` turns undo and redo off                       |
| `autoEditOnNavigate` | `false`          | Enter or Tab out of an edit opens the next cell's editor      |
| `flashWrittenCells`  | `true`           | Tint cells a paste or fill just wrote                         |

Selection, keyboard navigation, copy and the right-click menu are always on.

## Undo and redo

Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl/Cmd+Y) work out of the box. For buttons, select the flags so the component re-renders when they change:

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
<button disabled={!table.state.canRedo} onClick={() => table.redoCellChanges()}>
  Redo
</button>;
```

Undo and redo replay through `onCellsChange` with `info.source` set to `"undo"` or `"redo"`. Call `table.clearCellHistory()` after replacing the data wholesale.

## Persisting changes

`onCellsChange` receives `(changes, info)`. Each change has `rowId`, `rowIndex`, `columnId`, `oldValue`, `newValue` and `row`.

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Person>[], info: CellChangeInfo) => {
    setData((rows) => applyCellChanges(rows, changes));
    void savePeople(
      changes.map(({ rowId, columnId, newValue }) => ({
        rowId,
        columnId,
        newValue,
      })),
      info.source,
    );
  },
  [],
);
```

## Column resizing, sorting and pinning

These are plain TanStack Table v9 options.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  enableColumnResizing: true,
  columnResizeMode: "onChange",
  initialState: {
    sorting: [{ id: "name", desc: false }],
    columnPinning: { start: ["id"], end: [] },
  },
});
```

Client-side sorting and filtering run as soon as `sorting` or `columnFilters` state is set. Pass `manualSorting` or `manualFiltering` when the server does it.

## Grid props

```tsx
<table.Grid
  aria-label="People"
  theme={themes.dark}
  maxHeight="70vh"
  showFooter
  getRowClassName={(row) =>
    row.original.age === null ? "opacity-60" : undefined
  }
/>
```

`maxHeight` defaults to `var(--gt-table-height, 90vh)`. Other props: `rowHeight`, `className`, `ref`, `virtualizeColumns`, `stretchColumns`, `rowComponent`, `onClipboardError`.

## Custom editors and cells

- Write an inline editor as a `GridEditor` with `handleEditorKeyDown` and `gridCellInputClassName`.
- Use `overlayEditor(render, options)` for pickers, popovers and dialogs anchored to `props.cellRef`.
- Use `useGigatableCellActions()` in a display cell to start an edit or write a value from a button.
- Run `npx gigatable add cells` for editable select, date, number, popover and dialog editor source.

## Performance rules

1. Keep `columns`, editors and `getRowId` at module scope or memoized.
2. Keep `onCellsChange` stable with `useCallback` and update data with `applyCellChanges`, which preserves the identity of untouched rows.
3. Do not pass a `selector` that returns selection state from a large component; read it where it is drawn.
4. Keep cell renderers cheap and free of per-cell subscriptions.
5. Leave `virtualizeColumns` on for wide grids.
