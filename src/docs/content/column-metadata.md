---
title: "Column Options"
description: "Configure Gigatable column options: editor, per-row editability, value parsing, copy formatting, cleared values, fill, cell classes and header attributes."
summary: "Configure editors, parsing, clearing, fill, cell classes, and header attributes."
seoTitle: "Gigatable Column Options | React Grid Docs"
seoDescription: "Configure Gigatable column options: editor, per-row editability, value parsing, copy formatting, cleared values, fill, cell classes and header attributes."
section: "customization"
sectionTitle: "Customization"
keywords:
  [
    "column options",
    "editor",
    "parseValue",
    "getClearedValue",
    "enableCellFill",
    "headerProps",
  ]
audience: "consumer"
---

# Column Options

Gigatable's behaviour options sit directly on the column definition, next to TanStack's `accessorKey`, `header`, `cell` and `size`. Type columns as `GigatableColumnDef<TData>` and the options are checked without any module augmentation. Only two presentation fields live under `meta`.

## Reference

| Option                 | Type                                                       | Default               | Purpose                                                                  |
| ---------------------- | ---------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------ |
| `editor`               | `GridEditor<TData>`                                        | —                     | Makes the column editable. Paste, fill and clear only write such columns |
| `canEditCell`          | `(row: TData) => boolean`                                  | every row             | Per-row editability on top of `editor`                                   |
| `parseValue`           | `(text: string, row: TData) => unknown`                    | the text              | Turns typed and pasted text into the stored value; `undefined` rejects   |
| `createPasteParser`    | `() => (text, row) => unknown`                             | —                     | Builds one parser per multi-row paste                                    |
| `formatCopyValue`      | `(value: unknown) => string`                               | `String(value ?? "")` | Text placed on the clipboard                                             |
| `getClearedValue`      | `(row: TData) => unknown`                                  | `null`                | Value written by Delete, Backspace and cut                               |
| `enableCellFill`       | `boolean`                                                  | `true` when editable  | `false` keeps the column out of fill                                     |
| `formatFillPreview`    | `(value: unknown) => string`                               | `String(value ?? "")` | Text shown in cells a fill drag is about to write                        |
| `getCellClassName`     | `({ value, row, rowId, columnId }) => string \| undefined` | —                     | Extra classes for the cell's `<td>`                                      |
| `opensOnNavigate`      | `boolean \| ((row: TData) => boolean)`                     | `true`                | With `autoEditOnNavigate`, whether arriving here opens the editor        |
| `meta.headerProps`     | `React.ThHTMLAttributes<HTMLTableCellElement>` + `data-*`  | —                     | Extra attributes for the header `<th>`                                   |
| `meta.headerClassName` | `string`                                                   | —                     | Extra classes for the header `<th>`                                      |

## Complete Example

```tsx
import { numberEditor, type GigatableColumnDef } from "./gigatable";

type Result = { id: string; score: number | null; locked: boolean };

const scoreFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

const scoreColumn: GigatableColumnDef<Result> = {
  accessorKey: "score",
  header: "Score",
  size: 120,
  cell: ({ row }) =>
    row.original.score === null ? "" : scoreFormat.format(row.original.score),
  editor: numberEditor<Result>(),
  canEditCell: (row) => !row.locked,
  parseValue: (text) => {
    if (text.trim() === "") return null;
    const score = Number(text.replace(",", "."));
    return Number.isFinite(score) && score >= 0 && score <= 100
      ? score
      : undefined;
  },
  formatCopyValue: (value) => (value == null ? "" : String(value)),
  getClearedValue: () => null,
  enableCellFill: true,
  formatFillPreview: (value) => `${String(value ?? "")} pts`,
  getCellClassName: ({ value }) =>
    typeof value === "number" && value < 50 ? "score-low" : undefined,
  meta: {
    headerProps: {
      title: "Score from 0 to 100",
      "data-testid": "score-header",
    },
    headerClassName: "text-right",
  },
};
```

Define columns at module scope or memoize them. Cells compare the column definition by identity, so a column array rebuilt on every render re-renders every cell.

## Editability

A cell is editable when its column has an `editor` and `canEditCell`, if present, returns `true` for the row. Writes to any other cell are dropped, whatever their source: an edit, a paste, a fill, a clear or `table.writeCells`.

To make every column editable, set a default and opt columns out:

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  defaultColumn: { editor: textEditor() },
});
```

A column that should accept pasted and filled values but has nothing to open can use an editor of kind `"value"`. See [Custom Editors](/docs/custom-inputs/).

## Parsing

`parseValue` receives the text and the row and returns the value to store. Return `undefined` to reject the text: a rejected paste skips that cell, and a rejected inline edit is cancelled.

- **Paste** always calls it once per target cell.
- **`textEditor()` and `numberEditor()`** call it when the editor has no `parse` option of its own. Without a column `parseValue`, `numberEditor()` falls back to its own plain-number parser.
- **Custom editors** receive it bound to the row as `props.parseValue(text)`.
- **Fill** copies the source cell's stored value and does not parse.

`createPasteParser` is called once per column when a paste covers more than one row; the parser it returns handles that paste and is then discarded. Use it to build a lookup once instead of per cell. Keep `parseValue` as well: single-row pastes and typing use it.

```tsx
{
  accessorKey: "owner",
  editor: textEditor<Task>(),
  parseValue: (text) => findOwner(text)?.name,
  createPasteParser: () => {
    const byName = new Map(owners.map((owner) => [owner.name.toLowerCase(), owner]));
    return (text) => byName.get(text.trim().toLowerCase())?.name;
  },
}
```

## Copying and Clearing

`formatCopyValue` decides the clipboard text for a value. `getClearedValue` decides what Delete, Backspace and cut write; both need `enableCellClear: true` on the table. See [Clipboard & Paste](/docs/clipboard-paste/) and [History & Clearing](/docs/history-clearing/).

## Fill

Editable columns take part in fill once the table sets `cellFillMode`. `enableCellFill: false` removes a column both as a source and as a target. `formatFillPreview` formats the value shown in the cells under the drag. See [Fill Handle](/docs/fill-handle/).

## Cell Classes

`getCellClassName` runs for every rendered cell of the column and its result is added to the `<td>`. Keep it cheap and return stable strings:

```tsx
getCellClassName: ({ value, row }) =>
  row.locked ? "cell-locked" : value === null ? "cell-missing" : undefined,
```

## Auto-Edit on Navigate

With the table option `autoEditOnNavigate: true`, committing an edit with Enter or Tab opens the editor of the cell it lands on. `opensOnNavigate: false` makes a column pass: the cell is selected but its editor stays closed. A function decides per row.

```tsx
{
  accessorKey: "notes",
  editor: dialogEditor<Task, string>({ title: "Notes", renderEditor }),
  opensOnNavigate: false,
}
```

## Header Attributes

`meta.headerProps` is spread on the column's header cell and `meta.headerClassName` is appended to its classes. A `style` in `headerProps` is merged under the grid's own width and pinning styles. For header content, use the column's `header` renderer.

Continue with the [Editors API](/docs/editors-api/) for the `GridEditor` contract.
