# Gigatable React Data Grid CLI

[![npm version](https://img.shields.io/npm/v/gigatable.svg)](https://www.npmjs.com/package/gigatable)
[![npm downloads](https://img.shields.io/npm/dm/gigatable.svg)](https://www.npmjs.com/package/gigatable)
[![license](https://img.shields.io/badge/license-MIT-22c55e.svg)](https://github.com/aikenahac/gigatable/blob/master/LICENSE)

Gigatable is the open-source, source-installed React data grid with Excel-like interactions and TanStack control. It includes spreadsheet navigation, inline and overlay editors, range clearing, Excel-compatible copy/paste, directional fill, column resizing and pinning, row and column virtualization, and undo/redo, built on TanStack Table v9.

> **Install:** `npx gigatable init` copies the source files directly into your project. You own the code.

Gigatable core supplies grid interaction and basic text editing, not
application-specific cell UI. After `init`, optionally run
`npx gigatable add cells` to copy dependency-free starter source for selectors,
dates, numeric and range inputs, badges, progress displays, popovers, and
dialogs. The pack is excluded
from `init`, installs no dependencies, and is yours to adapt.
Its selectors and dates use custom keyboard-accessible listbox and calendar
source rather than requiring shadcn/ui or browser-native picker styling.

[Website](https://gigatable.dev/) · [Demo](https://gigatable.dev/demo/) · [Documentation](https://gigatable.dev/docs/) · [Comparisons](https://gigatable.dev/compare/) · [GitHub](https://github.com/aikenahac/gigatable)

## Product Fit

Choose Gigatable for React 19.2+ and TypeScript applications that need TanStack
Table control, spreadsheet-style data entry, and locally owned source. Choose a
different grid when formulas, workbooks, pivoting, extensive enterprise modules,
vendor support, or a non-React platform is central.

## Requirements

- React 19.2+
- TypeScript
- Tailwind CSS v4
- TanStack Table v9 (installed by `init`)
- Node 18+

## Install

```bash
npx gigatable init
```

This will:

1. Check for TypeScript and Tailwind CSS v4
2. Prompt for a target directory (default: `src/gigatable`)
3. Copy the grid source into your project
4. Install dependencies: `@tanstack/react-table@^9`, `@tanstack/react-store`, `@tanstack/react-virtual@^3`, `clsx`

## Upgrading from 1.x

Gigatable 2 is a breaking release built on TanStack Table v9. `<Gigatable>` and its `allow*` props, `EditableCell`, `meta.editable` and the handlers returned by `useGigatable` are gone: behaviour is table options, columns declare an `editor`, and your component owns the rows through `onCellsChange`. Running `npx gigatable init` over a 1.x directory replaces it after confirmation. Follow the [migration guide](https://gigatable.dev/docs/migrating-from-v1/).

## Quick Start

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

Your component owns the rows. Every edit, paste, fill, clear, undo and redo
arrives as one batch through `onCellsChange`, and `applyCellChanges` writes it
into your array. Always pass `getRowId`: selection, history and change batches
identify rows by id.

## Column Definitions

Use `GigatableColumnDef<TData>`, TanStack Table's column definition with the grid's column options. A column becomes editable by declaring an `editor`; its `cell` stays a plain display.

```tsx
// columns.tsx
import { numberEditor, textEditor, type GigatableColumnDef } from "./gigatable";

type MyRow = { id: string; name: string; score: number | null };

export const columns: GigatableColumnDef<MyRow>[] = [
  {
    accessorKey: "id",
    header: "ID",
    size: 80,
    // no editor — read-only
  },
  {
    accessorKey: "name",
    header: "Name",
    size: 200,
    editor: textEditor(),
  },
  {
    accessorKey: "score",
    header: "Score",
    size: 100,
    editor: numberEditor(),
    canEditCell: (row) => row.id !== "locked",
  },
];
```

`defaultColumn: { editor: textEditor() }` makes every column editable. No `tsconfig.json` changes or type augmentation files are needed.

### Custom editors

An editor exists only while its cell is edited. The grid owns the session: an editor calls `commit`, `close` or `cancel` and never opens or closes itself.

```tsx
import { useState } from "react";
import {
  gridCellInputClassName,
  handleEditorKeyDown,
  type GridEditor,
  type GridEditorProps,
} from "./gigatable";

function UpperCaseInput(props: GridEditorProps) {
  const [draft, setDraft] = useState(
    props.initialInput ?? String(props.value ?? ""),
  );
  return (
    <input
      autoFocus
      className={gridCellInputClassName}
      value={draft}
      onChange={(event) => setDraft(event.target.value.toUpperCase())}
      onBlur={() => props.commit(draft)}
      onKeyDown={(event) => handleEditorKeyDown(event, props, () => draft)}
    />
  );
}

export const upperCaseEditor: GridEditor = {
  kind: "inline",
  startsOnType: true,
  render: (props) => <UpperCaseInput {...props} />,
};
```

Use `overlayEditor(render, options)` for pickers, popovers and dialogs anchored to `props.cellRef`. See the [editors reference](https://gigatable.dev/docs/editors-api/).

## Cells Kit

```bash
npx gigatable add cells
```

Copies optional, dependency-free source into `./gigatable/cells`:

- Editors: `selectEditor`, `dateEditor`, `numberCellEditor`, `popoverEditor`, `dialogEditor`
- Displays: `BadgeCell`, `ProgressCell`, `CellTrigger`
- Parsers: `parseSelectValue`, `parseIsoDateValue`, `parseNumberCellValue`

```tsx
{
  accessorKey: "status",
  cell: ({ row }) => <BadgeCell label={row.original.status} tone="info" />,
  editor: selectEditor<Ticket, Status>({ options: statusOptions, ariaLabel: "Status" }),
  parseValue: parseSelectValue(statusOptions),
}
```

See [Optional cells](https://gigatable.dev/docs/optional-cells/).

## API Reference

### `useGigatable(options, selector?)`

Takes TanStack Table v9 options (without `features`) plus the grid options below and returns the table. The calling component does not re-render on table state changes unless you pass a `selector`; what it returns is `table.state`.

```tsx
const table = useGigatable(options, (state) => ({
  canUndo: state.gridHistory.past.length > 0,
  canRedo: state.gridHistory.future.length > 0,
}));

<button disabled={!table.state.canUndo} onClick={() => table.undoCellChanges()}>
  Undo
</button>;
```

| Option                 | Type                                             | Default          | Description                                                                 |
| ---------------------- | ------------------------------------------------ | ---------------- | --------------------------------------------------------------------------- |
| `columns`              | `GigatableColumnDef<TData>[]`                    | required         | Column definitions. Keep them at module scope or memoized.                  |
| `data`                 | `TData[]`                                        | required         | Your rows. The table never copies or mutates them.                          |
| `getRowId`             | `(row) => string`                                | —                | Always pass it: selection and history identify rows by id.                  |
| `onCellsChange`        | `(changes, info) => void`                        | —                | Receives every write as one batch. `info.source` says what caused it.       |
| `gridSelectionMode`    | `"range" \| "column" \| "cell"`                  | `"range"`        | Rectangles, ranges inside one column, or a single cell.                     |
| `enableCellPaste`      | `boolean`                                        | `false`          | Ctrl/Cmd+V and the context menu's Paste write into the grid.                |
| `enableCellClear`      | `boolean`                                        | `false`          | Delete/Backspace clear the selection; cut also clears.                      |
| `cellPasteMode`        | `"column-aware" \| "sequential"`                 | `"column-aware"` | Whether the grid's own copy pastes back into the columns it came from.      |
| `cellFillMode`         | `"none" \| "vertical" \| "horizontal" \| "both"` | `"none"`         | Shows the fill handle and sets the directions it drags in.                  |
| `gridHistoryLimit`     | `number`                                         | `30`             | Undo depth. `0` turns undo/redo off.                                        |
| `autoEditOnNavigate`   | `boolean`                                        | `false`          | An edit committed with Enter/Tab opens the editor of the cell it lands on.  |
| `flashWrittenCells`    | `boolean`                                        | `true`           | Briefly highlights cells a paste or fill wrote.                             |
| `enableColumnResizing` | `boolean`                                        | TanStack default | Shows resize handles. Use `columnResizeMode: "onChange"` for live resizing. |

Client sorting and filtering run as soon as `sorting` or `columnFilters` state is set; pass `manualSorting` / `manualFiltering` when the server does it. Pinning uses v9's `{ start: [...], end: [...] }` state.

### Column options

| Option                 | Type                                          | Description                                                                   |
| ---------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| `editor`               | `GridEditor`                                  | Makes the column editable. Paste, fill and clear only write editable columns. |
| `canEditCell`          | `(row) => boolean`                            | Per-row editability on top of `editor`.                                       |
| `parseValue`           | `(text, row) => unknown`                      | Turns typed and pasted text into the stored value. `undefined` rejects it.    |
| `createPasteParser`    | `() => (text, row) => unknown`                | Builds one parser per multi-row paste, e.g. to cache a lookup table.          |
| `formatCopyValue`      | `(value) => string`                           | Text placed on the clipboard for a value.                                     |
| `getClearedValue`      | `(row) => unknown`                            | Value written by Delete/cut. Default `null`.                                  |
| `enableCellFill`       | `boolean`                                     | `false` keeps the column out of fill.                                         |
| `formatFillPreview`    | `(value) => string`                           | Text shown in cells a fill drag is about to write.                            |
| `getCellClassName`     | `({ value, row, rowId, columnId }) => string` | Extra classes for a cell.                                                     |
| `opensOnNavigate`      | `boolean \| (row) => boolean`                 | With `autoEditOnNavigate`, whether arriving on this column opens its editor.  |
| `meta.headerProps`     | `ThHTMLAttributes`                            | Extra attributes for the header cell.                                         |
| `meta.headerClassName` | `string`                                      | Extra classes for the header cell.                                            |

### Table APIs

```ts
// Selection and navigation
table.getActiveCell(); // { rowId, columnId } | null
table.selectGridCell(rowId, columnId);
table.extendCellSelectionTo(rowId, columnId);
table.moveActiveCell("down", { extend: false, jump: false });
table.requestGridFocus({ rowId, columnId }); // scroll to it and focus it

// Editing
table.startCellEditing(rowId, columnId);
table.writeCells([{ rowId, columnId, value }], "edit"); // returns the CellChange[]

// Clipboard, clearing, history
table.copyCellSelection(); // TSV string | null
table.pasteCellText(tsv);
table.clearCellSelection();
table.undoCellChanges();
table.redoCellChanges();
table.getCanUndoCellChanges();
table.getCanRedoCellChanges();
table.clearCellHistory(); // after replacing the data wholesale
```

### `<table.Grid />`

Rendered inside `<table.AppTable>`.

| Prop                | Type                                        | Default                        | Description                                                    |
| ------------------- | ------------------------------------------- | ------------------------------ | -------------------------------------------------------------- |
| `theme`             | `GigatableTheme`                            | light                          | Colours, sizes and fonts.                                      |
| `maxHeight`         | `string`                                    | `var(--gt-table-height, 90vh)` | Height the grid scrolls within.                                |
| `rowHeight`         | `number`                                    | theme row height               | Fixed row height in px.                                        |
| `aria-label`        | `string`                                    | —                              | Accessible name of the grid.                                   |
| `className`         | `string`                                    | —                              | Classes for the grid's outer element.                          |
| `ref`               | `Ref<HTMLDivElement>`                       | —                              | The scroll container.                                          |
| `showFooter`        | `boolean`                                   | `false`                        | Sticky footer from the columns' `footer` definitions.          |
| `virtualizeColumns` | `boolean`                                   | `true`                         | Render only the unpinned columns in view.                      |
| `stretchColumns`    | `boolean`                                   | `true`                         | Grow columns to fill the grid until one is sized by hand.      |
| `rowComponent`      | `ComponentType<GigatableRowComponentProps>` | —                              | Wraps each body `<tr>`, e.g. for drag-and-drop row reordering. |
| `getRowClassName`   | `(row) => string \| undefined`              | —                              | Extra classes per row.                                         |
| `onClipboardError`  | `(error) => void`                           | —                              | The context menu's Paste could not read the clipboard.         |

### `CellChange`

What `onCellsChange` receives:

```ts
interface CellChange<TData> {
  rowId: string;
  /** Index of the row in the `data` array the table was given. */
  rowIndex: number;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  row: TData;
}

interface CellChangeInfo {
  source: "edit" | "paste" | "fill" | "clear" | "undo" | "redo";
}
```

## Keyboard Shortcuts

| Shortcut                              | Action                                              |
| ------------------------------------- | --------------------------------------------------- |
| Click                                 | Select cell without editing                         |
| Shift+Click / Drag                    | Extend range selection                              |
| Arrow keys                            | Move selection                                      |
| Shift+Arrow                           | Extend range                                        |
| Ctrl/Cmd+Arrow                        | Jump to the edge                                    |
| Home / End                            | Start / end of the row (with Ctrl/Cmd: of the grid) |
| PageUp / PageDown                     | Move one page                                       |
| Tab / Shift+Tab                       | Next / previous cell                                |
| Enter, F2, Double-click               | Enter edit mode                                     |
| Any printable key                     | Edit, starting with that character                  |
| Alt/Option-click or drag              | Edit with the dragged part of the text selected     |
| Alt/Option+ArrowDown                  | Open the cell's picker (overlay editor)             |
| Escape                                | Cancel edit, then collapse the range                |
| Ctrl/Cmd+A                            | Select everything                                   |
| Delete / Backspace                    | Clear selected editable cells                       |
| Ctrl/Cmd+C / X                        | Copy / cut selection to clipboard (TSV)             |
| Ctrl/Cmd+V                            | Paste from clipboard                                |
| Ctrl/Cmd+Z                            | Undo                                                |
| Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y          | Redo                                                |
| Right-click                           | Copy / Paste menu                                   |
| Drag the square at the range's corner | Fill                                                |
| Drag header border                    | Resize column                                       |
| Double-click header border            | Reset column width                                  |

Paste needs `enableCellPaste`, clearing needs `enableCellClear`, and the fill
handle needs a `cellFillMode` other than `"none"`. Editable cells clear to
`null`, or to the column's `getClearedValue(row)`.

## Column Resizing

Column resizing is a table option:

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  enableColumnResizing: true,
  columnResizeMode: "onChange",
});
```

Persist widths by restoring them through `initialState` and saving them from the sizing atom:

```tsx
import { useEffect } from "react";
import { useSelector } from "@tanstack/react-store";
import type { GigatableTable } from "./gigatable";

function PersistColumnSizing({ table }: { table: GigatableTable<MyRow> }) {
  const columnSizing = useSelector(table.atoms.columnSizing);
  useEffect(() => {
    window.localStorage.setItem("column-sizing", JSON.stringify(columnSizing));
  }, [columnSizing]);
  return null;
}
```

Pass the stored widths back as `initialState: { columnSizing }`.

## Theming

Four built-in presets are available: `themes.light`, `themes.dark`, `themes.minimal` and `themes.giga`. Pass one as the `theme` prop, or spread and override individual fields.

```tsx
import { themes } from "./gigatable";

// Use a preset
<table.Grid theme={themes.dark} />

// Customize on top of a preset
<table.Grid theme={{ ...themes.dark, header: { background: "var(--brand)" } }} />

// Partial custom theme — unset fields fall back to themes.light
<table.Grid theme={{ row: { height: 36 }, selection: { outline: "orange" } }} />
```

The `GigatableTheme` interface groups fields by visual area:

```ts
import type { GigatableTheme } from "./gigatable";

const myTheme: GigatableTheme = {
  header: { background: "#1e293b", textColor: "#f8fafc", height: 40 },
  row: { height: 32, background: "#ffffff", hoverBackground: "#f1f5f9" },
  cell: { borderColor: "#e2e8f0", fontSize: 13, paddingX: 12, paddingY: 6 },
  selection: {
    outline: "var(--primary)",
    rangeBackground: "rgba(59,130,246,0.1)",
  },
  paste: { highlightBackground: "rgba(134,239,172,0.25)" },
  fill: { previewBackground: "#eff4ff", previewTextColor: "#6b8ccd" },
};
```

All values accept strings (including CSS variable references like `"var(--primary)"`) or numbers (treated as `px`). A theme resolves to `--gt-*` CSS variables on the grid, so plain CSS can override any of them.

## Known Limitations

- **Tailwind CSS v4 required** — all styling uses Tailwind utility classes.
- **TypeScript only** — JavaScript projects are not supported.
- **No formula or workbook engine** — Gigatable is a data grid, not a spreadsheet runtime.
- **Paste format: TSV** — compatible with Excel and Google Sheets. JSON or CSV paste is not supported.
- **React 19.2+ and TanStack Table v9** — older versions are not supported.

## Sponsors

Gigatable is supported by [Preskok ThinkTank](https://thinktank.preskok.si/en/).

<a href="https://thinktank.preskok.si/en/" target="_blank" rel="noopener noreferrer">
  <img src="https://raw.githubusercontent.com/aikenahac/gigatable/refs/heads/master/public/preskok_thinktank.png" alt="Preskok Think Tank" width="220" />
</a>

## License

MIT
