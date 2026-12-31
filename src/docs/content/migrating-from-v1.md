---
title: "Migrating from 1.x"
description: "Upgrade a Gigatable 1.x installation to 2.0: new requirements, a step-by-step upgrade, the complete old-to-new API mapping and a before/after example."
summary: "Upgrade a 1.x installation to Gigatable 2.0 step by step."
seoTitle: "Migrating from Gigatable 1.x to 2.0 | Gigatable"
seoDescription: "Upgrade a Gigatable 1.x installation to 2.0: new requirements, a step-by-step upgrade, the complete old-to-new API mapping and a before/after example."
section: "start"
sectionTitle: "Start"
keywords:
  [
    "migration",
    "upgrade",
    "v2",
    "breaking changes",
    "tanstack table v9",
    "onCellsChange",
  ]
audience: "consumer"
---

# Migrating from 1.x

Gigatable 2.0 is a rewrite on TanStack Table v9 with a different public API. This page maps every 1.x concept to its replacement.

## Why 2.0

2.0 moves the grid's behavior into TanStack Table v9 features and gives the data back to the application:

- **The app owns the data.** 1.x copied `data` into its own state and mutated the copy. 2.0 reports every write as a batch through `onCellsChange` and never keeps a hidden copy.
- **Interaction state lives in the table's store.** Selection, editing and fill state are no longer React state at the root. Rows subscribe to a small derived slice, so a key press re-renders the two or three rows it touches.
- **Column widths are CSS variables.** A resize drag re-renders no body row.
- **History stores change batches**, not snapshots of the data.
- **Editing is declared, not rendered.** A column declares an `editor`; its `cell` stays a plain display.
- **No module augmentation.** Types come from the grid's features.

Measured on this repository's Biobank demo (production build, headless Chrome, 300 columns, milliseconds per interaction step; measurements on that demo, not guarantees):

| Interaction                             | 1.x    | 2.0    |
| --------------------------------------- | ------ | ------ |
| Arrow key, 1,000 rows                   | 5.9    | 2.0    |
| Shift+Arrow, 1,000 rows                 | 7.8    | 2.6    |
| Drag-select step, 1,000 rows            | 17     | 1.7    |
| Paste 200 × 3 cells, 1,000 rows         | 104    | 20     |
| Writing one cell, 100,000 rows          | 2,430  | 38     |
| Jump to the last row, 100,000 rows      | 794    | 5      |
| JS heap after a few edits, 100,000 rows | 2.7 GB | 148 MB |

## Requirements Changes

| Requirement                                 | 1.x      | 2.0                            |
| ------------------------------------------- | -------- | ------------------------------ |
| React                                       | 19       | **19.2** or newer              |
| `@tanstack/react-table`                     | 8        | 9                              |
| `@tanstack/react-store`                     | —        | required (installed by `init`) |
| `@tanstack/react-virtual`                   | 3        | 3                              |
| `clsx`                                      | required | required                       |
| Tailwind CSS                                | v4       | v4                             |
| `types/react-table.d.ts` in `tsconfig.json` | required | removed                        |

## Upgrade Steps

### 1. Upgrade React

Move `react` and `react-dom` to 19.2 or newer. The grid uses `useEffectEvent`.

### 2. Re-run `init` and overwrite

Commit your work first, then run the installer and confirm the overwrite of your existing Gigatable directory:

```bash
npx gigatable init
```

Overwriting replaces the whole directory, including a `cells/` folder and any local edits to the 1.x source. Re-apply customizations you still need from your git history. The installer also adds `@tanstack/react-table@^9`, `@tanstack/react-store`, `@tanstack/react-virtual@^3` and `clsx`.

The source layout changes from `data-table/`, `table/` and `types/` to `features/`, `grid/`, `theme/` and a few top-level modules. Keep importing from the directory's barrel (`./gigatable`).

### 3. Re-run `add cells` if you used the cells kit

```bash
npx gigatable add cells
```

The 1.x cell components wrapped `EditableCell` and do not work with 2.0. The new pack provides editor factories instead; see [the cells kit mapping](#cells-kit).

### 4. Remove the type augmentation from `tsconfig.json`

Delete the `types/react-table.d.ts` (or `.ts`) entry from `include`. The file no longer exists.

```json
{
  "include": ["src"]
}
```

Then type columns with `GigatableColumnDef<TData>` instead of TanStack's `ColumnDef<TData>`.

### 5. Move data ownership to your component

Hold the rows in your own state, pass `getRowId`, and apply change batches:

```tsx
const [data, setData] = useState(initialRows);
const onCellsChange = useCallback((changes: CellChange<Product>[]) => {
  setData((rows) => applyCellChanges(rows, changes));
}, []);

const table = useGigatable({ columns, data, getRowId, onCellsChange });
```

`useGigatable` now returns the table itself, not an object of handlers. Everything the handlers did is a table option or a table API.

### 6. Convert editable columns to `editor`

Replace `meta: { editable: true }` plus an `EditableCell` renderer with the `editor` column option. Move the remaining `meta` behavior fields to column options.

```tsx
// 1.x
{
  accessorKey: "price",
  header: "Price",
  cell: (cell) => <EditableCell {...cell} renderInput={PriceInput} />,
  meta: {
    editable: true,
    parsePastedValue: (value) => Number(value),
    getClearedValue: () => 0,
    allowFill: false,
  },
}

// 2.0
{
  accessorKey: "price",
  header: "Price",
  editor: numberEditor(),
  parseValue: (text) => {
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : undefined;
  },
  getClearedValue: () => 0,
  enableCellFill: false,
}
```

A custom `renderInput` component becomes a `GridEditor`; see [Custom Inputs](/docs/custom-inputs/) and the [Editors reference](/docs/editors-api/).

### 7. Replace `<Gigatable>` with `<table.Grid />`

```tsx
// 1.x
<Gigatable table={table} allowCellSelection allowRangeSelection theme={themes.giga} />

// 2.0
<table.AppTable>
  <table.Grid aria-label="Products" theme={themes.giga} />
</table.AppTable>
```

Feature props move to table options, listed below.

## API Mapping

### `<Gigatable>` props

| 1.x prop                           | 2.0                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `table={table}`                    | `<table.AppTable><table.Grid /></table.AppTable>`                               |
| `allowCellSelection`               | Always on                                                                       |
| `allowRangeSelection`              | `gridSelectionMode: "range"` (the default)                                      |
| `singleColumnCellSelection`        | `gridSelectionMode: "column"`                                                   |
| Cell selection without ranges      | `gridSelectionMode: "cell"`                                                     |
| `allowQuickEdit`                   | Always on: Alt/Option-click edits                                               |
| `allowPaste`, `paste`              | `enableCellPaste: true`                                                         |
| `pasteByColumnId`                  | `cellPasteMode: "column-aware"` (default) or `"sequential"`                     |
| `onPasteComplete`                  | `onCellsChange`, with `info.source === "paste"`                                 |
| `allowFillHandle`, `fillDirection` | `cellFillMode: "none" \| "vertical" \| "horizontal" \| "both"`                  |
| `applyFill`, `applyHorizontalFill` | Not needed; fills arrive in `onCellsChange` with `info.source === "fill"`       |
| `allowHistory`, `undo`, `redo`     | On by default; `gridHistoryLimit: 0` turns it off                               |
| Delete/Backspace clearing          | `enableCellClear: true`                                                         |
| `allowColumnResizing`              | `enableColumnResizing: true` table option (with `columnResizeMode: "onChange"`) |
| `allColumnsEditable`               | `defaultColumn: { editor: textEditor() }`                                       |
| `theme`                            | `theme` on `<table.Grid />`                                                     |
| `containerRef`                     | `ref` on `<table.Grid />` (the scroll container)                                |
| `tableStyle={{ width }}`           | Removed; see `stretchColumns` and `maxHeight`                                   |
| `children` (compound rendering)    | Removed; see [Removed Without Replacement](#removed-without-replacement)        |

New `<table.Grid />` props with no 1.x counterpart: `aria-label`, `className`, `maxHeight`, `rowHeight`, `showFooter`, `virtualizeColumns`, `stretchColumns`, `rowComponent`, `getRowClassName`, `onClipboardError`. See the [Grid reference](/docs/gigatable-api/).

### `useGigatable` options

| 1.x option                               | 2.0                                                   |
| ---------------------------------------- | ----------------------------------------------------- |
| `columns`                                | `columns`, typed `GigatableColumnDef<TData>[]`        |
| `data` (copied into internal state)      | `data` (yours; the grid never changes it)             |
| —                                        | `getRowId` (always pass it)                           |
| —                                        | `onCellsChange(changes, info)`                        |
| `history: true`                          | On by default                                         |
| `maxHistorySize` (default 20)            | `gridHistoryLimit` (default 30, `0` = off)            |
| `getSortedRowModel: getSortedRowModel()` | Not needed; client sorting and filtering are built in |
| Other TanStack v8 options                | TanStack Table v9 options, without `features`         |

The second argument is new: `useGigatable(options, selector?)`. See [Behavior Changes](#behavior-changes).

### `useGigatable` return values

| 1.x return value                    | 2.0                                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| `table`                             | The return value itself                                                                         |
| `paste`                             | `enableCellPaste: true`; programmatically `table.pasteCellText(tsv)`                            |
| `applyFill`, `applyHorizontalFill`  | `cellFillMode`; programmatically `table.writeCells(writes, "fill")`                             |
| `clearCells`                        | `table.clearCellSelection()`, or `table.writeCells(writes, "clear")` for specific cells         |
| `undo`, `redo`                      | `table.undoCellChanges()`, `table.redoCellChanges()`                                            |
| `canUndo`, `canRedo`                | The `selector` (reactive), or `table.getCanUndoCellChanges()` / `table.getCanRedoCellChanges()` |
| `clear`                             | `table.clearCellHistory()`                                                                      |
| `reset`                             | Set your own `data`, then `table.clearCellHistory()`                                            |
| `table.options.meta.updateCellData` | `table.writeCells([{ rowId, columnId, value }], "edit")`                                        |
| `table.options.meta.clearCellData`  | `table.writeCells(writes, "clear")`                                                             |

Writes address rows by id (`getRowId`), not by row index.

### Column metadata

| 1.x                                                    | 2.0 column option                                                                 |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `meta.editable` + `cell: <EditableCell renderInput />` | `editor: textEditor()` / `numberEditor()` / a `GridEditor` / `overlayEditor(...)` |
| `EditableCellInputProps`                               | `GridEditorProps`                                                                 |
| `meta.parsePastedValue(value, cell)`                   | `parseValue(text, row)`; also parses typed text                                   |
| `meta.getClearedValue(cell)`                           | `getClearedValue(row)`                                                            |
| `meta.allowFill`                                       | `enableCellFill`                                                                  |
| `meta.formatFillPreview(value, cell)`                  | `formatFillPreview(value)`                                                        |
| `meta.getCellClassName(cell)`                          | `getCellClassName({ value, row, rowId, columnId })`                               |
| `ColumnDef<TData>`                                     | `GigatableColumnDef<TData>`                                                       |

These are top-level column options now, not `meta` fields. `meta` keeps only presentation data: `meta.headerProps` and `meta.headerClassName`. New column options: `canEditCell`, `createPasteParser`, `formatCopyValue`, `opensOnNavigate`.

### Cells kit

| 1.x component (wrapping `EditableCell`) | 2.0                                                  |
| --------------------------------------- | ---------------------------------------------------- |
| `SelectCell`                            | `selectEditor(...)` with `parseSelectValue(options)` |
| `DateCell`                              | `dateEditor(...)` with `parseIsoDateValue`           |
| `NumberCell`                            | `numberCellEditor(...)` with `parseNumberCellValue`  |
| `PopoverCell`                           | `popoverEditor(...)`, with `CellTrigger` for display |
| `DialogCell`                            | `dialogEditor(...)`                                  |
| `BadgeCell`, `ProgressCell`             | Unchanged display components; use them in `cell`     |

```tsx
// 1.x
{
  accessorKey: "status",
  cell: (cell) => (
    <SelectCell {...cell} options={statusOptions} ariaLabel="Status" />
  ),
  meta: { editable: true },
}

// 2.0
{
  accessorKey: "status",
  cell: ({ row }) => <BadgeCell label={row.original.status} tone="info" />,
  editor: selectEditor<Ticket, Status>({
    options: statusOptions,
    ariaLabel: "Status",
  }),
  parseValue: parseSelectValue(statusOptions),
}
```

See [Optional Cells](/docs/optional-cells/) for each factory's options.

### Pinning and sorting

| 1.x                                            | 2.0                                              |
| ---------------------------------------------- | ------------------------------------------------ |
| `columnPinning: { left: [...], right: [...] }` | `columnPinning: { start: [...], end: [...] }`    |
| `getSortedRowModel: getSortedRowModel()`       | Built in; runs once `sorting` state is set       |
| `getFilteredRowModel: getFilteredRowModel()`   | Built in; runs once `columnFilters` state is set |
| Server-side sorting or filtering               | `manualSorting: true` / `manualFiltering: true`  |

```tsx
initialState: {
  columnPinning: { start: ["id"], end: [] },
  sorting: [{ id: "name", desc: false }],
}
```

## Before and After

### 1.x

```tsx
import type { ColumnDef } from "@tanstack/react-table";
import { EditableCell, Gigatable, themes, useGigatable } from "./gigatable";

type Product = { id: string; name: string; price: number | null };

const columns: ColumnDef<Product>[] = [
  { accessorKey: "id", header: "ID", size: 96 },
  {
    accessorKey: "name",
    header: "Name",
    size: 220,
    cell: (cell) => <EditableCell {...cell} renderInput={TextInput} />,
    meta: { editable: true },
  },
  {
    accessorKey: "price",
    header: "Price",
    size: 120,
    cell: (cell) => <EditableCell {...cell} renderInput={PriceInput} />,
    meta: {
      editable: true,
      parsePastedValue: (value) => Number(value),
      getClearedValue: () => 0,
      allowFill: false,
    },
  },
];

export function Products({ rows }: { rows: Product[] }) {
  const {
    table,
    paste,
    applyFill,
    applyHorizontalFill,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useGigatable({
    columns,
    data: rows,
    history: true,
    maxHistorySize: 50,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
  });

  return (
    <>
      <button type="button" disabled={!canUndo} onClick={undo}>
        Undo
      </button>
      <button type="button" disabled={!canRedo} onClick={redo}>
        Redo
      </button>
      <Gigatable
        table={table}
        allowCellSelection
        allowRangeSelection
        allowPaste
        paste={paste}
        onPasteComplete={(result) => {
          console.info(`${result.totalChanges} cells pasted`);
        }}
        allowFillHandle
        fillDirection="both"
        applyFill={applyFill}
        applyHorizontalFill={applyHorizontalFill}
        allowHistory
        undo={undo}
        redo={redo}
        allowColumnResizing
        theme={themes.giga}
      />
    </>
  );
}
```

### 2.0

```tsx
import { useCallback, useState } from "react";
import {
  applyCellChanges,
  numberEditor,
  textEditor,
  themes,
  useGigatable,
  type CellChange,
  type CellChangeInfo,
  type GigatableColumnDef,
} from "./gigatable";

type Product = { id: string; name: string; price: number | null };

// Module scope: column and editor identities must be stable.
const columns: GigatableColumnDef<Product>[] = [
  { accessorKey: "id", header: "ID", size: 96 },
  { accessorKey: "name", header: "Name", size: 220, editor: textEditor() },
  {
    accessorKey: "price",
    header: "Price",
    size: 120,
    editor: numberEditor(),
    parseValue: (text) => {
      const parsed = Number(text);
      return Number.isFinite(parsed) ? parsed : undefined;
    },
    getClearedValue: () => 0,
    enableCellFill: false,
  },
];

const getRowId = (row: Product) => row.id;

export function Products({ initialRows }: { initialRows: Product[] }) {
  const [data, setData] = useState(initialRows);

  const onCellsChange = useCallback(
    (changes: CellChange<Product>[], info: CellChangeInfo) => {
      setData((rows) => applyCellChanges(rows, changes));
      if (info.source === "paste") {
        console.info(`${changes.length} cells pasted`);
      }
    },
    [],
  );

  const table = useGigatable(
    {
      columns,
      data,
      getRowId,
      onCellsChange,
      gridHistoryLimit: 50,
      enableCellPaste: true,
      enableCellClear: true,
      cellFillMode: "both",
      enableColumnResizing: true,
      columnResizeMode: "onChange",
    },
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
        <table.Grid aria-label="Products" theme={themes.giga} />
      </table.AppTable>
    </>
  );
}
```

## Removed Without Replacement

| 1.x API                                                                                        | Use instead                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compound rendering: `Gigatable.Table`, `.Header`, `.Body`, `.Cell`, `.Footer`, `.FeatureGuide` | The grid renders itself. Customize through column `header`, `cell` and `footer` renderers, `showFooter`, `rowComponent`, `getRowClassName`, `meta.headerProps` and `meta.headerClassName` |
| `Table.*` primitives                                                                           | None. Render your own `<table>` if you need a non-grid table                                                                                                                              |
| `registerRowScroller`, `GigatableRowScroller`                                                  | None. The grid owns its virtualizers; scroll to a cell with `table.requestGridFocus({ rowId, columnId })`                                                                                 |
| `EditableCell`                                                                                 | The `editor` column option                                                                                                                                                                |
| `useQuickEdit`                                                                                 | None. Alt/Option-click editing is built in                                                                                                                                                |
| `GigatableCellState`, the 1.x `useGigatableContext()` value                                    | None. `useGigatableContext()` now returns the table inside `<table.AppTable>`; a cell reads its own actions with `useGigatableCellActions()`                                              |
| `types/react-table.d.ts`                                                                       | None. `GigatableColumnDef<TData>` carries the column options                                                                                                                              |

A custom row wraps the `<tr>` the grid gives it:

```tsx
function Row({ row, rowProps, children }: GigatableRowComponentProps<Product>) {
  return (
    <tr {...rowProps} data-row={row.id}>
      {children}
    </tr>
  );
}

<table.Grid aria-label="Products" rowComponent={Row} />;
```

## Behavior Changes

- **Selector-based re-rendering.** The component that calls `useGigatable` no longer re-renders on table state changes. Pass a `selector` as the second argument for the state it needs, read it from `table.state`, and read anything else where it is drawn with `useSelector(table.atoms.<slice>)` or `<table.Subscribe>`. Code that read `canUndo` or the selection during render must move to one of these.
- **The grid never changes `data`.** If `onCellsChange` does not apply a batch, the cell shows its old value. Rows that did not change must keep their identity; `applyCellChanges` does that.
- **Rows are addressed by id.** Pass `getRowId`. Change batches carry both `rowId` and `rowIndex`.
- **`parseValue` returning `undefined` rejects.** A rejected typed value cancels the edit and a rejected pasted cell is skipped. In 1.x whatever `parsePastedValue` returned was written. `parseValue` also applies to typed text, not only to paste.
- **Client sorting and filtering are built in.** They run as soon as `sorting` or `columnFilters` state is set. If the server already sorts or filters, pass `manualSorting` / `manualFiltering`, or the client re-sorts and re-filters what the server returned.
- **History is on by default** with a depth of 30 (1.x: off, 20). It records change batches and survives a new `data` array, so call `table.clearCellHistory()` after loading a different dataset. Undo and redo go through `onCellsChange` with `info.source` `"undo"` / `"redo"`.
- **Clearing is opt-in.** Delete and Backspace do nothing without `enableCellClear: true`.
- **Range selection is the default.** Use `gridSelectionMode: "cell"` to keep single-cell selection.
- **`--gt-table-height` is still honoured.** `maxHeight` defaults to `var(--gt-table-height, 90vh)`, so a wrapper that sets the variable keeps working; you can also pass `maxHeight` directly.
- **Columns stretch to fill the grid** by default until one is resized. Pass `stretchColumns={false}` for fixed widths.
- **Columns are virtualized** by default. Tests that query a cell far to the right without scrolling need `virtualizeColumns={false}`.
- **React 19.2 is the floor.** The grid imports `useEffectEvent`, which earlier React 19 releases do not export.
- **Pinning state uses `start` / `end`** instead of `left` / `right`.
