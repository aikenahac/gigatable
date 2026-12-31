---
title: "Columns & Editing"
description: "Define typed TanStack Table v9 columns, make them editable with editors, parse and validate values, and apply change batches to application-owned data."
summary: "Define typed columns, editors, value parsing, and change handling."
seoTitle: "Editable React Data Grid Cells and Columns | Gigatable"
seoDescription: "Define typed TanStack Table v9 columns, make them editable with editors, parse and validate values, and apply change batches to application-owned data."
section: "guides"
sectionTitle: "Guides"
keywords:
  [
    "columns",
    "editable",
    "editor",
    "parseValue",
    "onCellsChange",
    "applyCellChanges",
  ]
audience: "consumer"
---

# Columns & Editing

Gigatable columns are TanStack Table v9 column definitions typed as `GigatableColumnDef<TData>`. A column becomes editable when it declares an `editor`; its `cell` renderer stays a plain display.

For a complete implementation path—from TanStack’s headless model through selection, mutation history, and virtualization—read [Build an Editable Data Grid with TanStack Table](/guides/editable-tanstack-table/).

## Read-Only and Editable Columns

```tsx
import { numberEditor, textEditor, type GigatableColumnDef } from "./gigatable";

const columns: GigatableColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID", size: 96 },
  { accessorKey: "name", header: "Name", size: 200, editor: textEditor() },
  {
    accessorKey: "score",
    header: "Score",
    size: 120,
    cell: ({ row }) => row.original.score?.toFixed(1) ?? "—",
    editor: numberEditor(),
  },
];
```

`editor` is the behavior contract: paste, fill, clearing and keyboard editing only write columns that have one. The editor exists only while its cell is edited, so `cell` never needs to know about editing.

Keep `columns` and editors at module scope or memoized. Their identity is part of what the grid's memoized rows and cells compare.

## Built-In Editors

| Editor           | Behavior                                                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `textEditor()`   | Inline `<input>` filling the cell                                                                   |
| `numberEditor()` | The same input with a decimal keyboard; accepts `1234.5` and `1234,5`, and a blank clears to `null` |

Both take `format` (value to input text) and `parse` (input text to value; return `undefined` to reject). `textEditor` also takes `inputMode`, and `pasteIntoGrid: true` makes a paste inside the input paste across cells instead of into the input.

```tsx
editor: textEditor({
  format: (value) => String(value ?? ""),
  parse: (text) => text.trim(),
}),
```

For pickers, popovers, dialogs and your own inputs, see [Custom Inputs](/docs/custom-inputs/) and the [Editors reference](/docs/editors-api/). Ready-made select, date and number editors are in [Optional Cells](/docs/optional-cells/).

## Editing Lifecycle

- Click selects without starting an editor.
- Enter, F2 or double-click starts editing with the current value selected.
- Typing a printable character starts editing with that character (inline editors).
- Alt/Option-click starts editing; dragging over the text first opens the editor with that part selected.
- Enter commits and moves down; Shift+Enter commits and moves up.
- Tab or Shift+Tab commits and moves to the next or previous cell, wrapping at the end of a row.
- Escape cancels without changing the value.
- Blur commits the built-in editors' current value.

Set `autoEditOnNavigate: true` on the table to keep editing while moving: an edit committed with Enter or Tab opens the editor of the cell it lands on. A column opts out with `opensOnNavigate: false`, or decides per row with a function.

## Parse and Validate Values

`parseValue` turns typed and pasted text into the stored value. Return `undefined` to reject the input: a rejected edit is cancelled and a rejected pasted cell is skipped.

```tsx
{
  accessorKey: "score",
  header: "Score",
  editor: numberEditor(),
  parseValue: (text) => {
    if (text.trim() === "") return null;
    const score = Number(text.replace(",", "."));
    return Number.isFinite(score) && score >= 0 && score <= 100
      ? score
      : undefined;
  },
}
```

The second argument is the row, for rules that depend on other fields. Without `parseValue`, typing into a text column stores the text and typing into a `numberEditor` column stores a number or `null`. Pasted text follows the same rule: the column's `parseValue`, else the editor's own text parser. Declare `parseValue` on a non-text column whose editor has no text parser (a select, a date picker), or pasted text is stored as it is.

## Per-Row Editability and Cell Classes

```tsx
{
  accessorKey: "price",
  header: "Price",
  editor: numberEditor(),
  canEditCell: (row) => !row.locked,
  getCellClassName: ({ value }) =>
    typeof value === "number" && value < 0 ? "text-red-600" : undefined,
}
```

`canEditCell` is checked on top of `editor`. Cells that fail it cannot be opened and are skipped by paste, fill and clearing.

## Make Every Column Editable

Use TanStack's `defaultColumn` to give every column an editor. A column's own `editor` still wins.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  defaultColumn: { editor: textEditor() },
});
```

This is useful for admin tools or generated schemas, but explicit editors with `parseValue` give better typing of what reaches your data.

## Application-Owned Data

The grid never changes `data`. Every edit, paste, fill, clear, undo and redo arrives as one batch in `onCellsChange(changes, info)`:

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Row>[], info: CellChangeInfo) => {
    setData((rows) => applyCellChanges(rows, changes));
    if (info.source === "paste") {
      console.info(`${changes.length} cells pasted`, changes);
    }
  },
  [],
);
```

Each `CellChange` has `rowId`, `rowIndex` (the row's index in `data`), `columnId`, `oldValue`, `newValue` and `row`. `info.source` is `"edit"`, `"paste"`, `"fill"`, `"clear"`, `"undo"` or `"redo"`.

`applyCellChanges` returns a new array in which only the changed rows are new objects. Untouched rows keep their identity, which is what lets the grid re-render only what changed. Keep `onCellsChange` stable with `useCallback`.

> [!NOTE]
> `applyCellChanges` writes each value under its column id on a shallow copy of the row. For nested accessors or columns whose `id` differs from the field name, apply the changes yourself from `rowIndex`, `columnId` and `newValue`.

A write that does not change the value produces no change: `null`, `undefined` and `""` count as the same empty cell, and a number equals its string form.

## Write From a Display Cell

A `cell` renderer can start its own edit or write a value with `useGigatableCellActions`:

```tsx
function NoteCell({ value }: { value: string | null }) {
  const actions = useGigatableCellActions();
  return (
    <>
      <span className="truncate">{value}</span>
      <button type="button" onClick={() => actions?.write(null)}>
        Clear
      </button>
    </>
  );
}
```

`actions.edit()` opens the column's editor; `actions.write(value)` writes without opening it and is recorded for undo like an edit. The hook returns `null` outside a grid.

From outside the grid, use `table.startCellEditing(rowId, columnId)` and `table.writeCells([{ rowId, columnId, value }], "edit")`.

## Troubleshooting

| Symptom                              | Check                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| Enter does not open an editor        | The column needs an `editor`, and `canEditCell` must not reject the row        |
| An edit closes but the value reverts | `onCellsChange` must apply the batch and pass the new `data` back              |
| A typed or pasted value is dropped   | `parseValue` (or the editor's `parse`) returned `undefined`                    |
| Paste or fill skips a column         | Only columns with an `editor` are written                                      |
| Every cell re-renders on each change | `columns` or an editor is recreated on every render; move them to module scope |
| `editor` is not a known property     | Type columns as `GigatableColumnDef<TData>`                                    |
