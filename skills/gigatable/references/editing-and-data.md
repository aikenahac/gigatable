# Editing and Data

## Understand data ownership

The component owns the rows. `useGigatable` never copies or mutates `data`. Every edit, paste, fill, clear, undo, and redo reaches the app as one batch through `onCellsChange(changes, info)`:

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Person>[], info: CellChangeInfo) => {
    setData((rows) => applyCellChanges(rows, changes));
    if (info.source !== "undo" && info.source !== "redo") {
      void saveChanges(changes); // application persistence
    }
  },
  [],
);
```

- `info.source` is `"edit" | "paste" | "fill" | "clear" | "undo" | "redo"`.
- A `CellChange<TData>` has `rowId`, `rowIndex` (index in the `data` array the table was given), `columnId`, `oldValue`, `newValue`, and `row`.
- `applyCellChanges(data, changes)` returns a new array, copies only changed rows, and writes `row[columnId] = newValue` at `rowIndex`. Untouched rows keep their identity, so only edited rows re-render.
- Because it writes under the column id, editable columns should use flat `accessorKey`s. For nested or derived fields, write your own reducer over `changes` instead of `applyCellChanges`.
- Apply the batch to the same array that was passed as `data`. With server state, persist the changes and let refetched data flow back in, or update the query cache with `applyCellChanges`.
- Keep `onCellsChange` stable with `useCallback`, and always pass a stable `getRowId`.
- After replacing the data wholesale (new dataset, discard changes), call `table.clearCellHistory()`.

## Define editable columns

A column is editable when it has an `editor`. `cell` remains a plain display renderer.

```tsx
import { numberEditor, textEditor, type GigatableColumnDef } from "./gigatable";

type Person = {
  id: string;
  name: string;
  score: number | null;
  locked: boolean;
};

const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID" }, // read-only: no editor
  { accessorKey: "name", header: "Name", editor: textEditor() },
  {
    accessorKey: "score",
    header: "Score",
    cell: ({ row }) =>
      row.original.score === null ? "" : `${row.original.score} pts`,
    editor: numberEditor(),
    canEditCell: (row) => !row.locked,
    getClearedValue: () => 0,
    formatFillPreview: (value) => `${String(value)} pts`,
  },
];
```

Define columns and editors at module scope. An editor created inside a render gets a new identity each time.

Built-in editors (from the gigatable barrel):

- `textEditor(options?)` — inline `<input>`. Options: `format(value)`, `parse(text, row)` (return `undefined` to reject), `inputMode`, `pasteIntoGrid`.
- `numberEditor(options?)` — the same input with `inputMode: "decimal"`. Without a column `parseValue` it accepts `1234.5` and `1234,5`, turns a blank into `null`, and rejects anything else.
- `overlayEditor(render, options?)` and custom `GridEditor` objects — see `custom-cell-components.md`.

`defaultColumn: { editor: textEditor() }` makes every column editable.

## Handle typed values

Typed and pasted text goes through the column's `parseValue(text, row)`. Return the stored value, or `undefined` to reject it (the cell is left unchanged). Without `parseValue`, typed and pasted text use the editor's own `parseText` (as `numberEditor()` has), else the text is stored as a string. Fill copies the stored source value as it is.

```tsx
const quantityColumn: GigatableColumnDef<OrderLine> = {
  accessorKey: "quantity",
  header: "Quantity",
  editor: numberEditor(),
  parseValue: (text) => {
    if (text.trim() === "") return null;
    const quantity = Number(text.replace(",", "."));
    return Number.isInteger(quantity) && quantity >= 0 ? quantity : undefined;
  },
  formatCopyValue: (value) => (value === null ? "" : String(value)),
};
```

Every non-string column that can be pasted into needs a `parseValue`, or an editor with a `parseText` such as `numberEditor()`; otherwise a paste stores strings. Use `createPasteParser` to build one parser per paste when parsing needs a lookup shared across rows.

## Column options

| Option                 | Signature                                                  | Purpose                                                                    |
| ---------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| `editor`               | `GridEditor`                                               | Makes the column editable                                                  |
| `canEditCell`          | `(row) => boolean`                                         | Per-row editability on top of `editor`                                     |
| `parseValue`           | `(text, row) => unknown`                                   | Text to stored value; `undefined` rejects                                  |
| `createPasteParser`    | `() => (text, row) => unknown`                             | One parser per multi-row paste                                             |
| `formatCopyValue`      | `(value) => string`                                        | Clipboard text; default `String(value ?? "")`                              |
| `getClearedValue`      | `(row) => unknown`                                         | Value written by Delete/Backspace/cut; default `null`                      |
| `enableCellFill`       | `boolean`                                                  | `false` keeps an editable column out of fill                               |
| `formatFillPreview`    | `(value) => string`                                        | Text shown while a fill drag covers a cell                                 |
| `getCellClassName`     | `({ value, row, rowId, columnId }) => string \| undefined` | Extra classes for a cell                                                   |
| `opensOnNavigate`      | `boolean \| (row) => boolean`                              | With `autoEditOnNavigate`, whether arriving opens the editor; default true |
| `meta.headerProps`     | `ThHTMLAttributes` (+ `data-*`)                            | Extra header cell attributes                                               |
| `meta.headerClassName` | `string`                                                   | Extra header cell classes                                                  |

These are top-level column options, not `meta` fields. `meta` holds only the two header presentation fields.

## Write from code

```ts
table.startCellEditing(rowId, columnId); // open the editor
table.writeCells([{ rowId, columnId, value }], "edit"); // returns the CellChange[] it applied
```

`writeCells` drops writes to cells that are not editable and values that did not change, records the batch for undo, and calls `onCellsChange`.

## Editing lifecycle

- Single-click selects without editing.
- Enter, F2, double-click, or typing a printable character starts editing an editable cell. Typing replaces the value with the typed character.
- Alt/Option+click or drag starts editing with the dragged part of the text selected.
- Enter commits and moves down (Shift+Enter up); Tab commits and moves right (Shift+Tab left).
- Escape cancels; blur commits without moving.
- A rejected value (`undefined` from parsing) cancels the edit.
- With the table option `autoEditOnNavigate: true`, an edit committed with Enter/Tab opens the editor of the cell it lands on.
