# API Reference

Gigatable exposes its public API from the local `./gigatable` barrel file copied by the CLI.

## `useGigatable(options, selector?)`

Creates a TanStack Table v9 instance with Gigatable's features and returns it. `options` are TanStack Table options without `features`, plus the grid options below. The calling component does not re-render on table state changes unless it passes a `selector`; the selector's result is `table.state`.

```tsx
const table = useGigatable(
  { columns, data, getRowId, onCellsChange, enableCellPaste: true },
  (state) => ({ canUndo: state.gridHistory.past.length > 0 }),
);
```

### Grid options

| Option               | Type                                                           | Default          |
| -------------------- | -------------------------------------------------------------- | ---------------- |
| `onCellsChange`      | `(changes: CellChange<TData>[], info: CellChangeInfo) => void` | —                |
| `gridSelectionMode`  | `"range" \| "column" \| "cell"`                                | `"range"`        |
| `enableCellPaste`    | `boolean`                                                      | `false`          |
| `enableCellClear`    | `boolean`                                                      | `false`          |
| `cellPasteMode`      | `"column-aware" \| "sequential"`                               | `"column-aware"` |
| `cellFillMode`       | `"none" \| "vertical" \| "horizontal" \| "both"`               | `"none"`         |
| `gridHistoryLimit`   | `number`                                                       | `30`             |
| `autoEditOnNavigate` | `boolean`                                                      | `false`          |
| `flashWrittenCells`  | `boolean`                                                      | `true`           |

`info.source` is `"edit"`, `"paste"`, `"fill"`, `"clear"`, `"undo"` or `"redo"`.

### Column options

| Option                 | Type                                                       | Default               |
| ---------------------- | ---------------------------------------------------------- | --------------------- |
| `editor`               | `GridEditor<TData>`                                        | —                     |
| `canEditCell`          | `(row: TData) => boolean`                                  | —                     |
| `parseValue`           | `(text: string, row: TData) => unknown`                    | the text              |
| `createPasteParser`    | `() => (text, row) => unknown`                             | —                     |
| `formatCopyValue`      | `(value: unknown) => string`                               | `String(value ?? "")` |
| `getClearedValue`      | `(row: TData) => unknown`                                  | `null`                |
| `enableCellFill`       | `boolean`                                                  | `true` when editable  |
| `formatFillPreview`    | `(value: unknown) => string`                               | `String(value ?? "")` |
| `getCellClassName`     | `({ value, row, rowId, columnId }) => string \| undefined` | —                     |
| `opensOnNavigate`      | `boolean \| ((row: TData) => boolean)`                     | `true`                |
| `meta.headerProps`     | `React.ThHTMLAttributes<HTMLTableCellElement>`             | —                     |
| `meta.headerClassName` | `string`                                                   | —                     |

### Table APIs

```ts
// Selection and navigation
table.getActiveCell(); // { rowId, columnId } | null
table.getActiveCellBounds(); // { minRowIndex, maxRowIndex, minColumnIndex, maxColumnIndex } | null
table.getIsCellInActiveRange(rowId, columnId);
table.selectGridCell(rowId, columnId);
table.extendCellSelectionTo(rowId, columnId);
table.moveActiveCell("down", { extend: false, jump: false, wrap: false }); // boolean
table.moveActiveCellByRows(10);
table.moveActiveCellToEdge("end", false);
table.collapseCellSelection(); // boolean
table.requestGridFocus({ rowId, columnId }); // scroll to it and focus the active cell
table.getGridColumns();

// Editing
table.startCellEditing(rowId, columnId); // boolean
table.getEditingCell(); // GridEditingState | null
table.writeCells([{ rowId, columnId, value }], "edit"); // CellChange[]

// Clipboard and clearing
table.copyCellSelection(); // TSV string | null
table.pasteCellText(tsv); // CellChange[]
table.clearCellSelection(); // CellChange[]

// Fill
table.getCanFillColumn(columnId); // boolean

// History
table.undoCellChanges();
table.redoCellChanges();
table.getCanUndoCellChanges(); // boolean
table.getCanRedoCellChanges(); // boolean
table.clearCellHistory();
```

## `<table.AppTable>` and `<table.Grid>`

```tsx
<table.AppTable>
  <table.Grid aria-label="People" />
</table.AppTable>
```

`AppTable` provides the table through context. `Grid` props:

| Prop                | Type                                                     | Default                        |
| ------------------- | -------------------------------------------------------- | ------------------------------ |
| `theme`             | `GigatableTheme`                                         | `themes.light`                 |
| `maxHeight`         | `string`                                                 | `var(--gt-table-height, 90vh)` |
| `rowHeight`         | `number`                                                 | theme row height               |
| `aria-label`        | `string`                                                 | —                              |
| `className`         | `string`                                                 | —                              |
| `ref`               | `React.Ref<HTMLDivElement>`                              | —                              |
| `showFooter`        | `boolean`                                                | `false`                        |
| `virtualizeColumns` | `boolean`                                                | `true`                         |
| `stretchColumns`    | `boolean`                                                | `true`                         |
| `rowComponent`      | `React.ComponentType<GigatableRowComponentProps<TData>>` | —                              |
| `getRowClassName`   | `(row: GigatableRow<TData>) => string \| undefined`      | —                              |
| `onClipboardError`  | `(error: unknown) => void`                               | —                              |

A `rowComponent` spreads `rowProps` on its `<tr>` and renders `children`:

```tsx
function Row({ row, rowProps, children }: GigatableRowComponentProps<Person>) {
  return (
    <tr {...rowProps} data-row-kind={row.original.kind}>
      {children}
    </tr>
  );
}
```

`table.Subscribe` re-renders its children on selected state:

```tsx
<table.Subscribe selector={(state) => state.gridHistory.past.length}>
  {(steps) => <span>{steps} undo steps</span>}
</table.Subscribe>
```

## Editors

```ts
textEditor({ format?, parse?, inputMode?, pasteIntoGrid? }); // inline <input>
numberEditor({ format?, parse?, pasteIntoGrid? }); // accepts 1234.5 and 1234,5; blank is null
overlayEditor(render, { startsOnType?, leavesOnTab?, pastesIntoGrid? }); // popover, picker, dialog
```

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

`GridEditorProps`: `value`, `row`, `rowId`, `columnId`, `initialInput`, `initialSelection`, `trigger`, `cellRef`, `parseValue(text)`, `commit(value, { move? })`, `close({ move? })`, `cancel()`, `pasteIntoGrid(text)`.

Helpers for custom editors:

- `handleEditorKeyDown(event, editor, getValue, { enter? })`: Enter and Tab commit and move, Escape cancels. Returns whether the key was handled.
- `gridCellInputClassName`: classes for an input that fills the cell.

## Hooks and helpers

| Export                                   | Purpose                                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| `applyCellChanges(data, changes)`        | Applies a batch immutably; untouched rows keep their identity           |
| `useGigatableCellActions()`              | `{ edit, write }` for the cell being rendered, or `null` outside a grid |
| `useGigatableContext<TData>()`           | The table from the nearest `<table.AppTable>`                           |
| `createGigatableColumnHelper<TData>()`   | TanStack column helper typed for Gigatable                              |
| `parseTsv(text)`, `serializeTsv(matrix)` | The clipboard's TSV format                                              |
| `isEditableElement(element)`             | Whether an element is an input, textarea, select or contenteditable     |
| `themes`                                 | `light`, `dark`, `minimal`, `giga`                                      |
| `gigatableFeatures`                      | The TanStack feature set every Gigatable uses                           |

Read state where it is drawn:

```tsx
import { useSelector } from "@tanstack/react-store";

const isEditing = useSelector(
  table.atoms.gridEditing,
  (editing) => editing !== null,
);
```

## Types

`CellChange`, `CellChangeInfo`, `CellChangeSource`, `RecordedCellChange`, `GridCellWrite`, `GridEditor`, `GridEditorProps`, `GridEditTrigger`, `GridEditStart`, `GridTextRange`, `GridMove`, `GridMoveOptions`, `GridCellCoordinates`, `GridBounds`, `GridSelectionMode`, `GridPasteMode`, `GridFillMode`, `GridEditingState`, `GridHistoryState`, `GigatableColumnDef`, `GigatableColumnMeta`, `GigatableTable`, `GigatableInstance`, `GigatableRow`, `GigatableCell`, `GigatableColumn`, `GigatableHeader`, `GigatableFeatures`, `GigatableGridProps`, `GigatableRowComponentProps`, `GigatableCellActions`, `GigatableTheme`.

## Keyboard and pointer

| Input                                   | Action                                              |
| --------------------------------------- | --------------------------------------------------- |
| Arrow keys                              | Move the active cell                                |
| Shift + arrows, Shift + click, drag     | Extend the range                                    |
| Ctrl/Cmd + arrows                       | Jump to the edge                                    |
| Home / End                              | Start / end of the row; with Ctrl/Cmd, of the grid  |
| PageUp / PageDown                       | Move one page                                       |
| Tab / Shift+Tab                         | Next / previous cell                                |
| Enter, F2, double-click                 | Edit                                                |
| Any printable key                       | Edit, starting with that character                  |
| Alt/Option + click or drag              | Edit with the dragged part of the text selected     |
| Alt/Option + ArrowDown                  | Open the cell's overlay editor                      |
| Escape                                  | Cancel the edit, then collapse the range            |
| Ctrl/Cmd + A                            | Select everything                                   |
| Ctrl/Cmd + C / X / V                    | Copy, cut, paste (TSV, Excel and Sheets compatible) |
| Delete / Backspace                      | Clear the selection (`enableCellClear`)             |
| Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z or Y | Undo, redo                                          |
| Right-click                             | Copy / Paste menu                                   |
| Drag the square at the range's corner   | Fill (`cellFillMode`)                               |
| Double-click a resize handle            | Reset the column's width                            |
