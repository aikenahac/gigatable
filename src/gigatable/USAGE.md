# Gigatable React Data Grid — Usage Cheatsheet (v2)

Gigatable is an MIT-licensed, source-installed spreadsheet interaction layer for
TanStack Table v9. The copied React and TypeScript implementation belongs to
this application. It provides editable cells, range selection, keyboard
navigation, Excel-compatible TSV copy/paste, directional fill, clearing,
resizing, pinned columns, row and column virtualization, and undo/redo.

## Product fit

Use Gigatable for React data-entry and operational workflows where TanStack
Table should remain the state model and the team wants to own the rendered grid
source.

Use a different product when formulas, workbook files, cross-sheet references,
pivoting, extensive enterprise modules, vendor support, or a non-React platform
is a core requirement. TanStack Table is Gigatable's headless foundation, not a
competing rendered grid.

Documentation: https://gigatable.dev/docs/

Comparisons: https://gigatable.dev/compare/

Coming from 1.x: https://gigatable.dev/docs/migrating-from-v1/

## Requirements

- React 19.2 or newer
- TypeScript
- Tailwind CSS v4
- `@tanstack/react-table` 9, `@tanstack/react-store`, `@tanstack/react-virtual` 3, `clsx`
  (installed by `npx gigatable init`)

## The model in one paragraph

Your component owns the rows. `useGigatable` creates a TanStack table that
carries the grid's features; `<table.Grid />` draws it. Every edit, paste,
fill, clear, undo and redo reaches you as one batch of `CellChange`s through
`onCellsChange`, and `applyCellChanges` writes that batch into your array.
Columns become editable by declaring an `editor`. Selection, editing and fill
state live in the table's store, so moving the selection re-renders the two or
three rows it touches and nothing else.

## Quick start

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

Always pass `getRowId`: selection, history and change batches identify rows by
id, so they survive sorting, reordering and refetching.

## `useGigatable(options, selector?)`

Takes TanStack Table options (without `features`) plus the grid options below
and returns the table. The calling component does **not** re-render on table
state changes unless you pass a `selector`; what it returns is `table.state`.

```tsx
const table = useGigatable(options, (state) => ({
  canUndo: state.gridHistory.past.length > 0,
  canRedo: state.gridHistory.future.length > 0,
}));

<button disabled={!table.state.canUndo} onClick={() => table.undoCellChanges()}>
  Undo
</button>;
```

Read other state where it is used with `useSelector(table.atoms.<slice>)` from
`@tanstack/react-store`, or with `<table.Subscribe>`.

### Grid options

| Option                 | Type                                             | Default          | Purpose                                                                     |
| ---------------------- | ------------------------------------------------ | ---------------- | --------------------------------------------------------------------------- |
| `onCellsChange`        | `(changes, info) => void`                        | —                | Receives every write as one batch. `info.source` says what caused it.       |
| `gridSelectionMode`    | `"range" \| "column" \| "cell"`                  | `"range"`        | Rectangles, ranges inside one column, or a single cell.                     |
| `enableCellPaste`      | `boolean`                                        | `false`          | Ctrl/Cmd+V and the context menu's Paste write into the grid.                |
| `enableCellClear`      | `boolean`                                        | `false`          | Delete/Backspace clear the selection; cut also clears.                      |
| `cellPasteMode`        | `"column-aware" \| "sequential"`                 | `"column-aware"` | Whether the grid's own copy pastes back into the columns it came from.      |
| `cellFillMode`         | `"none" \| "vertical" \| "horizontal" \| "both"` | `"none"`         | Shows the fill handle and sets the directions it drags in.                  |
| `gridHistoryLimit`     | `number`                                         | `30`             | Undo depth. `0` turns undo/redo off.                                        |
| `autoEditOnNavigate`   | `boolean`                                        | `false`          | An edit committed with Enter/Tab opens the editor of the cell it lands on.  |
| `flashWrittenCells`    | `boolean`                                        | `true`           | Briefly highlights the cells a paste or fill wrote.                         |
| `enableColumnResizing` | `boolean`                                        | TanStack default | Shows resize handles. Use `columnResizeMode: "onChange"` for live resizing. |

Everything else is plain TanStack Table v9: `initialState`, `state`,
`on<Slice>Change`, `defaultColumn`, `enableSorting`, `manualSorting`, and so on.
Sorting and filtering run on the client as soon as `sorting` or `columnFilters`
state is set; pass `manualSorting` / `manualFiltering` when the server does it.
Pinning uses v9's `{ start: [...], end: [...] }` state.

### Column options

| Option                 | Type                                          | Purpose                                                                       |
| ---------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| `editor`               | `GridEditor`                                  | Makes the column editable. Paste, fill and clear only write editable columns. |
| `canEditCell`          | `(row) => boolean`                            | Per-row editability on top of `editor`.                                       |
| `parseValue`           | `(text, row) => unknown`                      | Turns typed and pasted text into the stored value. `undefined` rejects it.    |
| `createPasteParser`    | `() => (text, row) => unknown`                | Builds one parser per multi-row paste, e.g. to cache a lookup table.          |
| `formatCopyValue`      | `(value) => string`                           | Text placed on the clipboard for a value.                                     |
| `getClearedValue`      | `(row) => unknown`                            | Value written by Delete/cut. Default `null`.                                  |
| `enableCellFill`       | `boolean`                                     | `false` keeps the column out of fill.                                         |
| `formatFillPreview`    | `(value) => string`                           | Text shown in cells a fill drag is about to write.                            |
| `getCellClassName`     | `({ value, row, rowId, columnId }) => string` | Extra classes for a cell, e.g. to tint invalid values.                        |
| `opensOnNavigate`      | `boolean \| (row) => boolean`                 | With `autoEditOnNavigate`, whether arriving on this column opens its editor.  |
| `meta.headerProps`     | `ThHTMLAttributes`                            | Extra attributes for the header cell (`title`, `data-testid`).                |
| `meta.headerClassName` | `string`                                      | Extra classes for the header cell.                                            |

`defaultColumn: { editor: textEditor() }` makes every column editable.

### Table APIs

```ts
// Selection and navigation
table.getActiveCell(); // { rowId, columnId } | null
table.getActiveCellBounds(); // { minRowIndex, maxRowIndex, minColumnIndex, maxColumnIndex } | null
table.selectGridCell(rowId, columnId);
table.extendCellSelectionTo(rowId, columnId);
table.moveActiveCell("down", { extend: false, jump: false });
table.requestGridFocus({ rowId, columnId }); // scroll to it and focus it

// Editing
table.startCellEditing(rowId, columnId);
table.writeCells([{ rowId, columnId, value }], "edit"); // returns the CellChange[]
table.getEditingCell();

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

## `<table.Grid />` props

| Prop                | Type                                        | Default                        | Purpose                                                              |
| ------------------- | ------------------------------------------- | ------------------------------ | -------------------------------------------------------------------- |
| `theme`             | `GigatableTheme`                            | light                          | Colours, sizes and fonts. Presets: `themes.light/dark/minimal/giga`. |
| `maxHeight`         | `string`                                    | `var(--gt-table-height, 90vh)` | Height the grid scrolls within.                                      |
| `rowHeight`         | `number`                                    | theme row height               | Fixed row height in px.                                              |
| `aria-label`        | `string`                                    | —                              | Accessible name of the grid.                                         |
| `className`         | `string`                                    | —                              | Classes for the grid's outer element.                                |
| `ref`               | `Ref<HTMLDivElement>`                       | —                              | The scroll container.                                                |
| `showFooter`        | `boolean`                                   | `false`                        | Sticky footer from the columns' `footer` definitions.                |
| `virtualizeColumns` | `boolean`                                   | `true`                         | Render only the unpinned columns in view.                            |
| `stretchColumns`    | `boolean`                                   | `true`                         | Grow columns to fill the grid until one is sized by hand.            |
| `rowComponent`      | `ComponentType<GigatableRowComponentProps>` | —                              | Wraps each body `<tr>`, e.g. for drag-and-drop row reordering.       |
| `getRowClassName`   | `(row) => string \| undefined`              | —                              | Extra classes per row.                                               |
| `onClipboardError`  | `(error) => void`                           | —                              | The context menu's Paste could not read the clipboard.               |

A custom `rowComponent` spreads `rowProps` on its `<tr>` and renders `children`:

```tsx
function Row({ row, rowProps, children }: GigatableRowComponentProps<Person>) {
  return (
    <tr {...rowProps} data-archived={row.original.archived || undefined}>
      {children}
    </tr>
  );
}
```

## Editors

An editor exists only while its cell is edited; the column's `cell` renderer
stays a plain display. The grid owns the session: an editor calls `commit`,
`close` or `cancel` and never opens or closes itself.

```tsx
import { numberEditor, overlayEditor, textEditor } from "./gigatable";

textEditor(); // inline <input>; type-to-edit, Enter/Tab commit, Escape cancels
textEditor({
  format: (value) => String(value ?? ""),
  parse: (text) => text.trim(),
});
numberEditor(); // accepts 1234.5 and 1234,5; blank clears to null
```

Write a custom inline editor as a `GridEditor`:

```tsx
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

const upperCaseEditor: GridEditor = {
  kind: "inline",
  startsOnType: true,
  render: (props) => <UpperCaseInput {...props} />,
};
```

Use `overlayEditor(render, options)` for pickers, popovers and dialogs anchored
to `props.cellRef`. `leavesOnTab` lets Tab move on to the next cell (pickers),
`pastesIntoGrid` sends a paste to the grid (pickers without a text field), and
`startsOnType` opens the editor when the user types on the selected cell.

`GridEditorProps`: `value`, `row`, `rowId`, `columnId`, `initialInput`,
`initialSelection`, `trigger`, `cellRef`, `parseValue(text)`,
`commit(value, { move? })`, `close({ move? })`, `cancel()`, `pasteIntoGrid(text)`.

A display cell can start an edit or write a value itself:

```tsx
function ClearableCell({ value }: { value: string }) {
  const actions = useGigatableCellActions();
  return (
    <>
      {value}
      <button onClick={() => actions?.write(null)}>Clear</button>
    </>
  );
}
```

## Application-owned cells

The core includes the interaction layer and text/number editors. It does not
choose product-specific selectors, date pickers, sliders, badges, progress
displays, popovers or dialogs for your application. Add dependency-free starter
source after `init` with:

```bash
npx gigatable add cells
```

It copies editable source into `./gigatable/cells`:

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

## Keyboard and pointer

| Input                                          | Action                                              |
| ---------------------------------------------- | --------------------------------------------------- |
| Arrow keys                                     | Move the active cell                                |
| Shift + arrows, Shift + click, drag            | Extend the range                                    |
| Ctrl/Cmd + arrows                              | Jump to the edge                                    |
| Home / End (with Ctrl/Cmd: first/last row too) | Start / end of the row                              |
| PageUp / PageDown                              | Move one page                                       |
| Tab / Shift+Tab                                | Next / previous cell                                |
| Enter, F2, double-click                        | Edit                                                |
| Any printable key                              | Edit, starting with that character                  |
| Alt/Option + click or drag                     | Edit with the dragged part of the text selected     |
| Alt/Option + ArrowDown                         | Open the cell's picker (overlay editor)             |
| Escape                                         | Cancel the edit, then collapse the range            |
| Ctrl/Cmd + A                                   | Select everything                                   |
| Ctrl/Cmd + C / X / V                           | Copy, cut, paste (TSV, Excel and Sheets compatible) |
| Delete / Backspace                             | Clear the selection                                 |
| Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z or Y        | Undo, redo                                          |
| Right-click                                    | Copy / Paste menu                                   |
| Drag the square at the range's corner          | Fill                                                |
| Double-click a resize handle                   | Reset the column's width                            |

## Theming

```tsx
<table.Grid theme={themes.dark} />
<table.Grid theme={{ ...themes.light, selection: { outline: "#7c3aed", rangeBackground: "#ede9fe" } }} />
```

A theme resolves to `--gt-*` CSS variables set inline on the grid element, so
change them through the `theme` prop (a value may itself be `var(--your-token)`).
`--gt-table-height` is the exception: set it on any ancestor to control the
default height.

## Performance rules

1. Keep `columns`, editors and `getRowId` at module scope or memoized.
2. Keep `onCellsChange` stable (`useCallback`) and update data with
   `applyCellChanges`, which preserves the identity of untouched rows.
3. Do not pass a `selector` that returns selection state from a large
   component; read it where it is drawn.
4. Keep cell renderers cheap and free of per-cell subscriptions.
5. Leave `virtualizeColumns` on for wide grids.

## Agent skill

```bash
npx skills add aikenahac/gigatable --skill gigatable
```
