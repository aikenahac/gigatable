# API Reference

Gigatable 2. Confirm exact signatures against the installed `index.ts` and source before coding.

## Public values

```ts
useGigatable;
applyCellChanges;
createGigatableColumnHelper;
useGigatableContext;
useGigatableCellActions;
textEditor;
numberEditor;
overlayEditor;
handleEditorKeyDown;
gridCellInputClassName;
isEditableElement;
parseTsv;
serializeTsv;
themes;
gigatableFeatures;
```

There is no `Gigatable` component, `EditableCell`, or `useQuickEdit`.

## Public types

```ts
GigatableColumnDef; // <TData, TValue = unknown>
GigatableColumnMeta;
GigatableTable; // <TData>
GigatableInstance; // <TData, TSelected = null>, the return type of useGigatable
GigatableRow;
GigatableCell;
GigatableColumn;
GigatableHeader;
GigatableFeatures;
GigatableGridProps;
GigatableRowComponentProps;
GigatableCellActions;
GigatableTheme;
CellChange; // <TData>
CellChangeInfo;
CellChangeSource;
RecordedCellChange;
GridCellWrite;
GridEditor; // <TData>
GridEditorProps; // <TData>
GridEditStart;
GridEditTrigger;
GridTextRange;
GridMove;
GridMoveOptions;
GridBounds;
GridCellCoordinates;
GridSelectionMode;
GridFillMode;
GridPasteMode;
GridEditingState;
GridHistoryState;
```

## `useGigatable(options, selector?)`

`options` are TanStack Table v9 options without `features`, plus the grid options below. Returns the table. `selector(state)` chooses what the calling component re-renders on; its result is `table.state`. Without it the component never re-renders on table state.

| Option                 | Type                                                           | Default                                  |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------- |
| `columns`              | `GigatableColumnDef<TData>[]`                                  | required                                 |
| `data`                 | `TData[]`                                                      | required                                 |
| `getRowId`             | `(row, index) => string`                                       | pass it always                           |
| `onCellsChange`        | `(changes: CellChange<TData>[], info: CellChangeInfo) => void` | —                                        |
| `gridSelectionMode`    | `"range" \| "column" \| "cell"`                                | `"range"`                                |
| `enableCellPaste`      | `boolean`                                                      | `false`                                  |
| `enableCellClear`      | `boolean`                                                      | `false`                                  |
| `cellPasteMode`        | `"column-aware" \| "sequential"`                               | `"column-aware"`                         |
| `cellFillMode`         | `"none" \| "vertical" \| "horizontal" \| "both"`               | `"none"`                                 |
| `gridHistoryLimit`     | `number`                                                       | `30`; `0` = off                          |
| `autoEditOnNavigate`   | `boolean`                                                      | `false`                                  |
| `flashWrittenCells`    | `boolean`                                                      | `true`                                   |
| `enableColumnResizing` | `boolean`                                                      | TanStack default; set `true` for handles |

Other TanStack options apply unchanged: `initialState`, `state`, `on<Slice>Change`, `defaultColumn`, `columnResizeMode`, `enableSorting`, `manualSorting`, `manualFiltering`. Pinning state is `{ start, end }`.

## Change types

```ts
interface CellChange<TData> {
  rowId: string;
  rowIndex: number; // index in the data array the table was given
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  row: TData;
}

type CellChangeSource = "edit" | "paste" | "fill" | "clear" | "undo" | "redo";
interface CellChangeInfo {
  source: CellChangeSource;
}

interface GridCellWrite {
  rowId: string;
  columnId: string;
  value: unknown;
}
```

`applyCellChanges(data, changes)` returns a new array with `row[columnId] = newValue` applied; untouched rows keep their identity.

## Column options

Top-level on the column definition (not in `meta`):

```ts
editor?: GridEditor<TData>;
canEditCell?: (row: TData) => boolean;
parseValue?: (text: string, row: TData) => unknown; // undefined rejects
createPasteParser?: () => (text: string, row: TData) => unknown;
formatCopyValue?: (value: unknown) => string;
getClearedValue?: (row: TData) => unknown; // default null
enableCellFill?: boolean; // default true for editable columns
formatFillPreview?: (value: unknown) => string;
getCellClassName?: (context: { value: unknown; row: TData; rowId: string; columnId: string }) => string | undefined;
opensOnNavigate?: boolean | ((row: TData) => boolean); // default true
meta?: { headerProps?: React.ThHTMLAttributes<HTMLTableCellElement>; headerClassName?: string };
```

## Table APIs

```ts
// Selection and navigation
table.getActiveCell(); // { rowId, columnId } | null
table.getActiveCellBounds(); // { minRowIndex, maxRowIndex, minColumnIndex, maxColumnIndex } | null
table.selectGridCell(rowId, columnId);
table.extendCellSelectionTo(rowId, columnId);
table.moveActiveCell("down", { extend: false, jump: false }); // returns boolean
table.requestGridFocus({ rowId, columnId }); // scroll to it and focus it

// Editing
table.startCellEditing(rowId, columnId); // returns boolean
table.getEditingCell();
table.writeCells([{ rowId, columnId, value }], "edit"); // returns CellChange[]

// Clipboard and clearing
table.copyCellSelection(); // TSV string | null
table.pasteCellText(tsv); // CellChange[]; no-op unless enableCellPaste
table.clearCellSelection(); // CellChange[]; no-op unless enableCellClear

// History
table.undoCellChanges();
table.redoCellChanges();
table.getCanUndoCellChanges();
table.getCanRedoCellChanges();
table.clearCellHistory();
```

State slices for selectors: `state.gridHistory` (`{ past, future }`), `state.gridEditing` (the edit session or `null`), plus TanStack's `columnSizing`, `columnPinning`, `columnVisibility`, `sorting`, `columnFilters`. The same slices are atoms under `table.atoms`.

## `<table.Grid />` props

Render inside `<table.AppTable>`. No prop is required.

| Prop                | Type                                                | Default                        |
| ------------------- | --------------------------------------------------- | ------------------------------ |
| `aria-label`        | `string`                                            | —                              |
| `theme`             | `GigatableTheme`                                    | light preset                   |
| `maxHeight`         | `string`                                            | `var(--gt-table-height, 90vh)` |
| `rowHeight`         | `number`                                            | theme row height               |
| `showFooter`        | `boolean`                                           | `false`                        |
| `virtualizeColumns` | `boolean`                                           | `true`                         |
| `stretchColumns`    | `boolean`                                           | `true`                         |
| `rowComponent`      | `ComponentType<GigatableRowComponentProps<TData>>`  | —                              |
| `getRowClassName`   | `(row: GigatableRow<TData>) => string \| undefined` | —                              |
| `onClipboardError`  | `(error: unknown) => void`                          | —                              |
| `className`         | `string`                                            | —                              |
| `ref`               | `Ref<HTMLDivElement>`                               | —                              |

`GigatableRowComponentProps<TData>`: `row`, `rowProps` (spread on the `<tr>`), `children`.

## Editors

```ts
textEditor(options?: {
  format?: (value: unknown) => string;
  parse?: (text: string, row: TData) => unknown; // undefined rejects
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  pasteIntoGrid?: boolean; // default false
}): GridEditor<TData>;

numberEditor(options?): GridEditor<TData>; // textEditor options without inputMode

overlayEditor(
  render: (props: GridEditorProps<TData>) => React.ReactNode,
  options?: { startsOnType?: boolean; leavesOnTab?: boolean; pastesIntoGrid?: boolean }, // all default false
): GridEditor<TData>;

handleEditorKeyDown(
  event: React.KeyboardEvent,
  editor: Pick<GridEditorProps, "commit" | "cancel">,
  getValue: () => unknown,
  options?: { enter?: boolean | "without-shift" },
): boolean;

interface GridEditorProps<TData> {
  value: unknown;
  row: TData;
  rowId: string;
  columnId: string;
  initialInput: string | null;
  initialSelection: { start: number; end: number } | null;
  trigger: "enter" | "f2" | "type" | "double-click" | "alt-click" | "navigate" | "api";
  cellRef: React.RefObject<HTMLTableCellElement | null>;
  parseValue: (text: string) => unknown;
  commit: (value: unknown, options?: { move?: GridMove }) => void;
  close: (options?: { move?: GridMove }) => void;
  cancel: () => void;
  pasteIntoGrid: (text: string) => void;
}
```

`useGigatableCellActions()` returns `{ edit(trigger?, start?), write(value) } | null` for the cell being rendered.

## Optional cells kit (`./gigatable/cells`, after `npx gigatable add cells`)

```ts
selectEditor<TData, TValue extends string>({ options, ariaLabel, placeholder?, renderOption? });
dateEditor<TData>({ ariaLabel, min?, max? }); // ISO YYYY-MM-DD strings
numberCellEditor<TData>({ ariaLabel, min?, max?, step?, variant?: "number" | "range", tone?, suffix? });
popoverEditor<TData, TValue>({ ariaLabel, renderEditor, details?, contentClassName? });
dialogEditor<TData, TValue>({ title, description?, renderEditor });
parseSelectValue(options); // (text) => TValue | undefined
parseIsoDateValue; // (text) => string | null | undefined
parseNumberCellValue(min?, max?); // (text) => number | null | undefined
BadgeCell; // { label, tone?, className? }
ProgressCell; // { value, max?, label, tone?, formatValue?, className? }
CellTrigger; // { children, ariaLabel?, variant?: "text" | "button", className? }
```
