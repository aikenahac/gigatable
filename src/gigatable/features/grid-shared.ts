import type {
  Column,
  Row,
  RowData,
  Table,
  TableFeatures,
} from "@tanstack/react-table";
import type React from "react";
import type { GigatableFeatures, GigatableTable } from "../gigatable-features";

/** Where the selection goes after an edit is committed, or a key moves it. */
export type GridMove = "up" | "down" | "left" | "right";

/** What started an edit session. */
export type GridEditTrigger =
  | "enter"
  | "f2"
  | "type"
  | "double-click"
  | "alt-click"
  | "navigate"
  | "api";

/** Character offsets of a text selection, e.g. the part of a value dragged over with Alt held. */
export interface GridTextRange {
  start: number;
  end: number;
}

/** How an edit starts, beyond its trigger. */
export interface GridEditStart {
  /** The printable key that started the edit (type-to-edit). */
  initialInput?: string | null;
  /** The part of the value the editor's input starts with selected. */
  initialSelection?: GridTextRange | null;
}

/** A rectangle in display indexes (rows in render order, columns start-pinned → center → end-pinned). */
export interface GridBounds {
  minRowIndex: number;
  maxRowIndex: number;
  minColumnIndex: number;
  maxColumnIndex: number;
}

/** A request to write one cell. Writes to cells that cannot be edited are dropped. */
export interface GridCellWrite {
  rowId: string;
  columnId: string;
  value: unknown;
}

/** A single cell modification. Every edit, paste, fill, clear, undo and redo reaches the consumer as a list of these. */
export interface CellChange<TData extends RowData = RowData> {
  rowId: string;
  /** Index of the row in the `data` array the table was given. */
  rowIndex: number;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  row: TData;
}

/**
 * A change as undo/redo keeps it: ids and values only. The row object and index are looked up again when it is replayed
 * (rows move and are refetched in between), so history never holds on to old row objects.
 */
export type RecordedCellChange = Pick<
  CellChange,
  "rowId" | "columnId" | "oldValue" | "newValue"
>;

export type CellChangeSource =
  | "edit"
  | "paste"
  | "fill"
  | "clear"
  | "undo"
  | "redo";

export interface CellChangeInfo {
  source: CellChangeSource;
}

/**
 * What an editor receives while its cell is edited. The table owns the session: an editor never opens or closes itself,
 * it calls `commit`, `close` or `cancel`, and the table moves the selection and asks for focus.
 */
export interface GridEditorProps<TData extends RowData = RowData> {
  value: unknown;
  row: TData;
  rowId: string;
  columnId: string;
  /** The printable key that started the edit (type-to-edit), or null. */
  initialInput: string | null;
  /** The part of the value to select when the input opens (an Alt+drag over the cell's text), or null. */
  initialSelection: GridTextRange | null;
  trigger: GridEditTrigger;
  /** The cell element, the natural `triggerRef` for popover editors. */
  cellRef: React.RefObject<HTMLTableCellElement | null>;
  /** The column's `parseValue` bound to this row; without one, the editor's `parseText`, else the text itself. */
  parseValue: (text: string) => unknown;
  /** Writes `value` (when it differs) and ends the session; `move` then moves the selection like Enter/Tab would. */
  commit: (value: unknown, options?: { move?: GridMove }) => void;
  /** Ends the session for an editor that saved the value itself. */
  close: (options?: { move?: GridMove }) => void;
  /** Ends the session without saving. */
  cancel: () => void;
  /** Ends the session and pastes the text from the active cell, exactly like Ctrl/Cmd+V on a selected cell. */
  pasteIntoGrid: (text: string) => void;
}

/**
 * A column's editor (the `editor` column option).
 * - `inline`: `render` replaces the cell content while editing.
 * - `overlay`: `render` is shown next to the cell (popover, modal) while the cell keeps showing its value.
 * - `value`: nothing to open; the cell only takes values from paste, fill, clear and undo.
 *
 * Editors exist only while their cell is edited; the column's `cell` stays a display. A display can still start the edit
 * or write a value itself (a button, a clear icon) with `useGigatableCellActions()`.
 *
 * Editors that don't read the row (most) are `GridEditor` and fit any table; one that does is `GridEditor<TRow>`.
 */
export interface GridEditor<TData extends RowData = RowData> {
  kind: "inline" | "overlay" | "value";
  render?: (props: GridEditorProps<TData>) => React.ReactNode;
  /** Typing a printable character on the selected cell starts editing with it. Default: true for `inline`. */
  startsOnType?: boolean;
  /** Parses typed text for a column that has no `parseValue` of its own (e.g. a plain number). */
  parseText?: (text: string) => unknown;
  /**
   * `overlay` only: Tab / Shift+Tab that the editor doesn't handle itself end the edit without saving and move to the
   * next / previous cell, opening its editor like Tab out of an inline editor does. For pickers (a menu, a calendar, a
   * search list) that are done once something is picked; leave it off for forms and dialogs whose fields Tab moves between.
   */
  leavesOnTab?: boolean;
  /**
   * `overlay` only: a paste while the editor is open ends the edit and pastes into the grid, as on the selected cell. For
   * pickers that have no text field of their own to paste into (a calendar).
   */
  pastesIntoGrid?: boolean;
}

/** The table every grid feature works on: Gigatable's feature set, row data unknown to the features. */
export type GridTable = GigatableTable<RowData>;

/**
 * The one cast between TanStack's feature hooks and the grid features. `TableFeature` hooks receive the table typed for
 * whatever feature set registers them, but the grid features call each other's APIs (editing moves with navigation, fill
 * and paste write through editing), which only exist on Gigatable's table.
 *
 * @param {Table<TFeatures, TData>} table The table a feature hook received.
 * @return {GridTable} The same table, typed with Gigatable's features.
 */
export const asGridTable = <
  TFeatures extends TableFeatures,
  TData extends RowData,
>(
  table: Table<TFeatures, TData>,
): GridTable => table as unknown as GridTable;

/**
 * The row with `rowId`, or undefined when it is no longer in the data (a refetch, page change or removal). Unlike
 * `table.getRow`, which throws for unknown ids.
 *
 * @param {GigatableTable<TData>} table The table.
 * @param {string} rowId The row id.
 * @return {Row<GigatableFeatures, TData> | undefined} The row.
 */
export const findGridRow = <TData extends RowData>(
  table: GigatableTable<TData>,
  rowId: string,
): Row<GigatableFeatures, TData> | undefined =>
  table.getCoreRowModel().rowsById[rowId];

/** The last item of an array (`Array.prototype.at(-1)` without needing an ES2022 `lib`). */
export const last = <T>(items: ReadonlyArray<T>): T | undefined =>
  items[items.length - 1];

export type GridRow = Row<GigatableFeatures, RowData>;
export type GridColumn = Column<GigatableFeatures, RowData, unknown>;

/**
 * The rows and columns inside display-index bounds. Indexes outside the rendered rows or columns are skipped. Callers
 * loop over both arrays themselves, so a large range never allocates an object per cell.
 *
 * @param {GridTable} table The table.
 * @param {GridBounds} bounds The rectangle.
 * @return {{ rows: Array<GridRow>; columns: Array<GridColumn> }} The rows and columns of the rectangle.
 */
export const getBoundsAxes = (
  table: GridTable,
  bounds: GridBounds,
): { rows: Array<GridRow>; columns: Array<GridColumn> } => ({
  rows: table
    .getRowModel()
    .rows.slice(bounds.minRowIndex, bounds.maxRowIndex + 1),
  columns: table
    .getGridColumns()
    .slice(bounds.minColumnIndex, bounds.maxColumnIndex + 1),
});
