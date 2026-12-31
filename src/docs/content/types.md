---
title: "Exported Types"
description: "Reference every TypeScript type Gigatable exports: cell changes, editors, selection and bounds, table, row and column aliases, grid props and themes."
summary: "Use Gigatable's exported TypeScript types."
seoTitle: "Gigatable TypeScript Types | React Data Grid Docs"
seoDescription: "Reference every TypeScript type Gigatable exports: cell changes, editors, selection and bounds, table, row and column aliases, grid props and themes."
section: "reference"
sectionTitle: "Reference"
keywords:
  [
    "types",
    "typescript",
    "CellChange",
    "GridEditor",
    "GigatableColumnDef",
    "GigatableTable",
  ]
audience: "consumer"
---

# Exported Types

All types are exported from the local `./gigatable` barrel. There is no module augmentation file to include: column options, table options and table APIs are typed through Gigatable's feature set, so `GigatableColumnDef<TData>` and the table returned by `useGigatable` are fully typed on their own.

```ts
import type {
  CellChange,
  CellChangeInfo,
  GigatableColumnDef,
  GridEditor,
  GridEditorProps,
} from "./gigatable";
```

The shapes below abbreviate generics: wherever `TData` appears, the source constrains it to TanStack's `RowData`, and `CellChange`, `GridEditor` and `GridEditorProps` default it to `RowData`.

## Overview

| Type                                  | Purpose                                                            |
| ------------------------------------- | ------------------------------------------------------------------ |
| `CellChange<TData>`                   | One cell modification delivered to `onCellsChange`                 |
| `CellChangeInfo`                      | Second argument of `onCellsChange`: `{ source }`                   |
| `CellChangeSource`                    | What caused a batch                                                |
| `RecordedCellChange`                  | A change as history keeps it: ids and values only                  |
| `GridCellWrite`                       | One write request for `table.writeCells`                           |
| `GridEditor<TData>`                   | A column's editor                                                  |
| `GridEditorProps<TData>`              | Props an editor's `render` receives                                |
| `GridEditTrigger`                     | What started an edit session                                       |
| `GridEditStart`                       | Initial input and selection for an edit started from code          |
| `GridTextRange`                       | Character offsets of a text selection                              |
| `GridMove`                            | A direction: `"up" \| "down" \| "left" \| "right"`                 |
| `GridMoveOptions`                     | Options of `table.moveActiveCell`                                  |
| `GridCellCoordinates`                 | `{ rowId, columnId }`                                              |
| `GridBounds`                          | A rectangle in display indexes                                     |
| `GridSelectionMode`                   | `"range" \| "column" \| "cell"`                                    |
| `GridPasteMode`                       | `"sequential" \| "column-aware"`                                   |
| `GridFillMode`                        | `"none" \| "vertical" \| "horizontal" \| "both"`                   |
| `GridEditingState`                    | The open edit session in table state                               |
| `GridHistoryState`                    | Undo and redo batches in table state                               |
| `GigatableColumnDef<TData, TValue>`   | A column definition with Gigatable's column options                |
| `GigatableColumnMeta`                 | The `meta` fields the grid reads                                   |
| `GigatableTable<TData>`               | The TanStack table typed with Gigatable's features                 |
| `GigatableInstance<TData, TSelected>` | What `useGigatable` returns: the table plus components and `state` |
| `GigatableRow<TData>`                 | A row of a Gigatable                                               |
| `GigatableCell<TData>`                | A cell of a Gigatable                                              |
| `GigatableColumn<TData>`              | A column instance of a Gigatable                                   |
| `GigatableHeader<TData>`              | A header instance of a Gigatable                                   |
| `GigatableFeatures`                   | The feature set type, for TanStack generics                        |
| `GigatableGridProps<TData>`           | Props of `<table.Grid>`                                            |
| `GigatableRowComponentProps<TData>`   | Props of a custom `rowComponent`                                   |
| `GigatableCellActions`                | What `useGigatableCellActions()` returns                           |
| `GigatableTheme`                      | The `theme` prop                                                   |

## Changes

### `CellChange<TData>`

```ts
interface CellChange<TData> {
  rowId: string;
  rowIndex: number;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  row: TData;
}
```

`rowIndex` is the index of the row in the `data` array the table was given, not its position on screen, so it stays correct while the grid is sorted or filtered. `row` is the row object before the change.

### `CellChangeInfo` and `CellChangeSource`

```ts
type CellChangeSource = "edit" | "paste" | "fill" | "clear" | "undo" | "redo";

interface CellChangeInfo {
  source: CellChangeSource;
}
```

```tsx
const onCellsChange = (changes: CellChange<Person>[], info: CellChangeInfo) => {
  setData((rows) => applyCellChanges(rows, changes));
  if (info.source === "paste") {
    showToast(`${changes.length} cells pasted`);
  }
};
```

### `GridCellWrite`

```ts
interface GridCellWrite {
  rowId: string;
  columnId: string;
  value: unknown;
}
```

The input of `table.writeCells(writes, source)`. Writes to cells that cannot be edited are dropped.

### `RecordedCellChange`

```ts
type RecordedCellChange = Pick<
  CellChange,
  "rowId" | "columnId" | "oldValue" | "newValue"
>;
```

History stores these instead of full changes. The row object and index are looked up again when a batch is replayed, so undo survives sorting, reordering and refetching.

## Editors

### `GridEditor<TData>`

```ts
interface GridEditor<TData> {
  kind: "inline" | "overlay" | "value";
  render?: (props: GridEditorProps<TData>) => React.ReactNode;
  startsOnType?: boolean;
  parseText?: (text: string) => unknown;
  leavesOnTab?: boolean;
  pastesIntoGrid?: boolean;
}
```

### `GridEditorProps<TData>`

```ts
interface GridEditorProps<TData> {
  value: unknown;
  row: TData;
  rowId: string;
  columnId: string;
  initialInput: string | null;
  initialSelection: GridTextRange | null;
  trigger: GridEditTrigger;
  cellRef: React.RefObject<HTMLTableCellElement | null>;
  parseValue: (text: string) => unknown;
  commit: (value: unknown, options?: { move?: GridMove }) => void;
  close: (options?: { move?: GridMove }) => void;
  cancel: () => void;
  pasteIntoGrid: (text: string) => void;
}
```

Both are described field by field in the [Editors API](/docs/editors-api/).

### `GridEditTrigger`, `GridEditStart`, `GridTextRange`, `GridMove`

```ts
type GridEditTrigger =
  | "enter"
  | "f2"
  | "type"
  | "double-click"
  | "alt-click"
  | "navigate"
  | "api";

interface GridEditStart {
  initialInput?: string | null;
  initialSelection?: GridTextRange | null;
}

interface GridTextRange {
  start: number;
  end: number;
}

type GridMove = "up" | "down" | "left" | "right";
```

`GridEditStart` is the fourth argument of `table.startCellEditing` and the second of `useGigatableCellActions().edit`.

## Selection and Navigation

```ts
type GridSelectionMode = "range" | "column" | "cell";

interface GridCellCoordinates {
  rowId: string;
  columnId: string;
}

interface GridBounds {
  minRowIndex: number;
  maxRowIndex: number;
  minColumnIndex: number;
  maxColumnIndex: number;
}

interface GridMoveOptions {
  extend?: boolean;
  jump?: boolean;
  wrap?: boolean;
}
```

`GridBounds` uses display indexes: rows in render order, columns start-pinned, then centre, then end-pinned. Both ends are inclusive. Translate them with `table.getRowModel().rows` and `table.getGridColumns()`:

```ts
const bounds = table.getActiveCellBounds();
if (bounds) {
  const rows = table
    .getRowModel()
    .rows.slice(bounds.minRowIndex, bounds.maxRowIndex + 1);
  const columns = table
    .getGridColumns()
    .slice(bounds.minColumnIndex, bounds.maxColumnIndex + 1);
}
```

## Modes

```ts
type GridPasteMode = "sequential" | "column-aware";
type GridFillMode = "none" | "vertical" | "horizontal" | "both";
```

Values of the `cellPasteMode` and `cellFillMode` table options.

## State

### `GridEditingState`

```ts
interface GridEditingState {
  session: number;
  rowId: string;
  columnId: string;
  initialInput: string | null;
  initialSelection: GridTextRange | null;
  trigger: GridEditTrigger;
}
```

The value of `table.getEditingCell()` and of the `gridEditing` state slice. `session` increments per edit, so a late commit from an editor that already closed is ignored.

### `GridHistoryState`

```ts
interface GridHistoryState {
  past: RecordedCellChange[][];
  future: RecordedCellChange[][];
}
```

Batches oldest first. One batch is one edit, paste, fill or clear.

## Table, Row and Column Aliases

These are TanStack Table's types with Gigatable's feature set filled in.

```ts
type GigatableFeatures = typeof gigatableFeatures;
type GigatableTable<TData> = Table<GigatableFeatures, TData>;
type GigatableColumnDef<TData, TValue = unknown> = ColumnDef<
  GigatableFeatures,
  TData,
  TValue
>;
type GigatableRow<TData> = Row<GigatableFeatures, TData>;
type GigatableCell<TData> = Cell<GigatableFeatures, TData, unknown>;
type GigatableColumn<TData> = Column<GigatableFeatures, TData, unknown>;
type GigatableHeader<TData> = Header<GigatableFeatures, TData, unknown>;
```

Use `GigatableColumnDef<TData>` for column arrays and `GigatableTable<TData>` for components that receive the table as a prop:

```tsx
const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "name", header: "Name", editor: textEditor() },
];

function Toolbar({ table }: { table: GigatableTable<Person> }) {
  return <button onClick={() => table.undoCellChanges()}>Undo</button>;
}
```

### `GigatableInstance<TData, TSelected>`

```ts
type GigatableInstance<TData, TSelected = null> = ReturnType<
  typeof useGigatable<TData, TSelected>
>;
```

The exact return type of `useGigatable`: a `GigatableTable<TData>` with `AppTable`, `Grid`, `Subscribe` and `state: TSelected`. Use it when a component needs the components as well as the APIs.

### `GigatableColumnMeta`

```ts
interface GigatableColumnMeta {
  headerProps?: React.ThHTMLAttributes<HTMLTableCellElement> & {
    [key: `data-${string}`]: string | undefined;
  };
  headerClassName?: string;
}
```

Presentation-only column data. Behaviour lives in the column options; see [Column Options](/docs/column-metadata/).

## Component Props

### `GigatableGridProps<TData>`

```ts
interface GigatableGridProps<TData> {
  theme?: GigatableTheme;
  rowHeight?: number;
  maxHeight?: string;
  rowComponent?: React.ComponentType<GigatableRowComponentProps<TData>>;
  getRowClassName?: (row: GigatableRow<TData>) => string | undefined;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
  "aria-label"?: string;
  showFooter?: boolean;
  virtualizeColumns?: boolean;
  stretchColumns?: boolean;
  onClipboardError?: (error: unknown) => void;
}
```

### `GigatableRowComponentProps<TData>`

```ts
interface GigatableRowComponentProps<TData> {
  row: GigatableRow<TData>;
  rowProps: React.HTMLAttributes<HTMLTableRowElement> & {
    "data-row-id": string;
    "aria-rowindex": number;
  };
  children: React.ReactNode;
}
```

Defaults and behaviour are in the [Grid API](/docs/gigatable-api/).

### `GigatableCellActions`

```ts
interface GigatableCellActions {
  edit: (trigger?: GridEditTrigger, start?: GridEditStart) => void;
  write: (value: unknown) => void;
}
```

See [Hooks & Helpers](/docs/hooks-context-api/).

## `GigatableTheme`

```ts
interface GigatableTheme {
  header?: {
    background?: string;
    textColor?: string;
    borderColor?: string;
    height?: string | number;
    fontSize?: string | number;
    fontFamily?: string;
    fontWeight?: string | number;
  };
  row?: {
    height?: string | number;
    background?: string;
    hoverBackground?: string;
  };
  cell?: {
    borderColor?: string;
    fontSize?: string | number;
    fontFamily?: string;
    fontWeight?: string | number;
    textColor?: string;
    paddingX?: string | number;
    paddingY?: string | number;
  };
  selection?: {
    outline?: string;
    rangeBackground?: string;
  };
  paste?: {
    highlightBackground?: string;
    highlightBorderColor?: string;
  };
  fill?: {
    previewBackground?: string;
    previewTextColor?: string;
  };
}
```

Every group and field is optional; missing values fall back to `themes.light`. See [Theming](/docs/theming/).

## Optional Cells Kit Types

The kit installed by `npx gigatable add cells` exports its own types from `./gigatable/cells`: `CellOption`, `CellTone`, `CellLabel`, `OverlayCellEditorProps`, and the option and prop types `SelectEditorOptions`, `DateEditorOptions`, `NumberCellEditorOptions`, `NumberCellVariant`, `PopoverEditorOptions`, `DialogEditorOptions`, `BadgeCellProps`, `ProgressCellProps` and `CellTriggerProps`. See [Optional Cells](/docs/optional-cells/).
