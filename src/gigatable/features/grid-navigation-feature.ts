import { batch } from "@tanstack/react-store";
import type {
  CellSelectionBounds,
  CellSelectionState,
  Column,
  OnChangeFn,
  RowData,
  TableFeature,
  TableFeatures,
  Updater,
} from "@tanstack/react-table";
import {
  assignTableAPIs,
  functionalUpdate,
  makeStateUpdater,
} from "@tanstack/react-table";
import type { GridMove, GridTable } from "./grid-shared";
import { asGridTable, last } from "./grid-shared";

/** `range`: any rectangle. `column`: rectangles stay in the anchor's column. `cell`: one cell at a time. */
export type GridSelectionMode = "range" | "column" | "cell";

export interface GridCellCoordinates {
  rowId: string;
  columnId: string;
}

/**
 * Focus intent. `token` is bumped whenever the table itself moved the selection (keyboard, pointer, a finished edit, a
 * closed menu): the grid gives the active cell DOM focus once per token. Nothing else — a re-render, a data refresh, an
 * API call from outside — ever moves focus. `reveal` is the cell the request scrolls into view, if any.
 */
export interface GridFocusState {
  token: number;
  reveal: GridCellCoordinates | null;
  /** Open the active cell's editor once it has focus (an edit streak arriving on it). */
  openEditor: boolean;
  /** Focus has since moved to an element outside the grid, which keeps it (see `releaseGridFocus`). */
  released: boolean;
}

export interface TableState_GridNavigation {
  gridFocus: GridFocusState;
}

export interface TableOptions_GridNavigation {
  /** Default `range`. Constrains every selection change, including pointer drags. */
  gridSelectionMode?: GridSelectionMode;
  onGridFocusChange?: OnChangeFn<GridFocusState>;
}

export interface GridMoveOptions {
  /** Shift: grow the active range instead of moving it. */
  extend?: boolean;
  /** Ctrl/Cmd: go to the edge. */
  jump?: boolean;
  /** Tab: continue on the next/previous row at the end of a row. */
  wrap?: boolean;
}

export interface Table_GridNavigation<
  TFeatures extends TableFeatures,
  TData extends RowData,
> {
  /** Visible leaf columns in render order: start-pinned, center, end-pinned. */
  getGridColumns: () => Array<Column<TFeatures, TData, unknown>>;
  /** Row id → display index, for the rendered row model. */
  getGridRowIndexes: () => ReadonlyMap<string, number>;
  /** Column id → display index, matching `getGridColumns`. */
  getGridColumnIndexes: () => ReadonlyMap<string, number>;
  /** The anchor of the active range: the cell that holds focus and receives Enter, typing and paste. */
  getActiveCell: () => GridCellCoordinates | null;
  /** Display-index bounds of the active range. */
  getActiveCellBounds: () => CellSelectionBounds | null;
  getIsCellInActiveRange: (rowId: string, columnId: string) => boolean;
  /** Selects one cell and asks for focus on it. */
  selectGridCell: (rowId: string, columnId: string) => void;
  /** Moves (or with `extend`, grows) the selection. Returns false when there was nowhere to go. */
  moveActiveCell: (direction: GridMove, options?: GridMoveOptions) => boolean;
  /** Page Up/Down. */
  moveActiveCellByRows: (count: number) => void;
  /** Home/End within the row; with `jump`, the first/last cell of the grid. */
  moveActiveCellToEdge: (edge: "start" | "end", jump: boolean) => void;
  /** Moves the active range's focus corner, e.g. during a pointer drag. */
  extendCellSelectionTo: (rowId: string, columnId: string) => void;
  /** Escape on a range: collapse it onto the active cell. Returns false when there was nothing to collapse. */
  collapseCellSelection: () => boolean;
  /**
   * Asks for DOM focus on the active cell; with a target, also scrolls that cell into view. With `openEditor`, the cell's
   * editor opens once the cell has focus, so the editor's overlay gives focus back to the cell when it closes.
   */
  requestGridFocus: (
    target?: GridCellCoordinates | null,
    options?: { openEditor?: boolean },
  ) => void;
  /**
   * Focus moved to an element outside the grid: the pending request still scrolls, but leaves focus there. An editor that
   * saves on blur asks for focus while the browser is moving it to what the user clicked (the page's search field, say).
   */
  releaseGridFocus: () => void;
}

// Declaration merging must repeat TanStack's type parameters, used or not.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "@tanstack/react-table" {
  interface Plugins {
    gridNavigationFeature: TableFeature;
  }
  interface TableState_FeatureMap {
    gridNavigationFeature: TableState_GridNavigation;
  }
  interface TableOptions_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridNavigationFeature: TableOptions_GridNavigation;
  }
  interface Table_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridNavigationFeature: Table_GridNavigation<TFeatures, TData>;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

const MOVE_DELTAS: Record<GridMove, { rows: number; columns: number }> = {
  up: { rows: -1, columns: 0 },
  down: { rows: 1, columns: 0 },
  left: { rows: 0, columns: -1 },
  right: { rows: 0, columns: 1 },
};

/**
 * Keeps one range and applies the selection mode: `column` collapses ranges onto the anchor's column, `cell` onto the
 * anchor itself.
 *
 * @param {CellSelectionState} ranges The ranges about to be stored.
 * @param {GridSelectionMode} mode The table's selection mode.
 * @return {CellSelectionState} The constrained ranges (the same array when nothing changed).
 */
export const constrainCellSelection = (
  ranges: CellSelectionState,
  mode: GridSelectionMode,
): CellSelectionState => {
  const single = ranges.length > 1 ? ranges.slice(-1) : ranges;
  const range = single[0];
  if (!range || mode === "range") {
    return single;
  }
  const focusColumnId = range.anchorColumnId;
  const focusRowId = mode === "cell" ? range.anchorRowId : range.focusRowId;
  return range.focusColumnId === focusColumnId &&
    range.focusRowId === focusRowId
    ? single
    : [{ ...range, focusColumnId, focusRowId }];
};

const toIndexMap = (
  items: ReadonlyArray<{ id: string }>,
): ReadonlyMap<string, number> => {
  const indexes = new Map<string, number>();
  for (let index = 0; index < items.length; index++) {
    indexes.set(items[index].id, index);
  }
  return indexes;
};

const getActiveCell = (table: GridTable): GridCellCoordinates | null => {
  const active = last(table.atoms.cellSelection.get());
  return active
    ? { rowId: active.anchorRowId, columnId: active.anchorColumnId }
    : null;
};

const getIsCellInActiveRange = (
  table: GridTable,
  rowId: string,
  columnId: string,
): boolean => {
  const bounds = table.getActiveCellBounds();
  const rowIndex = table.getGridRowIndexes().get(rowId);
  const columnIndex = table.getGridColumnIndexes().get(columnId);
  if (!bounds || rowIndex === undefined || columnIndex === undefined) {
    return false;
  }
  return (
    rowIndex >= bounds.minRowIndex &&
    rowIndex <= bounds.maxRowIndex &&
    columnIndex >= bounds.minColumnIndex &&
    columnIndex <= bounds.maxColumnIndex
  );
};

const requestGridFocus = (
  table: GridTable,
  target?: GridCellCoordinates | null,
  { openEditor = false }: { openEditor?: boolean } = {},
): void => {
  table.options.onGridFocusChange?.((old) => ({
    token: old.token + 1,
    reveal: target ?? null,
    openEditor,
    released: false,
  }));
};

const releaseGridFocus = (table: GridTable): void => {
  table.options.onGridFocusChange?.((old) =>
    old.released ? old : { ...old, released: true },
  );
};

const selectGridCell = (
  table: GridTable,
  rowId: string,
  columnId: string,
): void => {
  batch(() => {
    table.setFocusedCell(rowId, columnId);
    table.requestGridFocus({ rowId, columnId });
  });
};

const extendCellSelectionTo = (
  table: GridTable,
  rowId: string,
  columnId: string,
): void => {
  const active = last(table.atoms.cellSelection.get());
  if (
    !active ||
    (active.focusRowId === rowId && active.focusColumnId === columnId)
  ) {
    return;
  }
  table.setCellSelection([
    { ...active, focusRowId: rowId, focusColumnId: columnId },
  ]);
};

/**
 * Arrow keys, Ctrl/Cmd+arrows and Tab. With `extend` the range's focus corner moves and the anchor stays; otherwise the
 * selection collapses onto the new cell.
 *
 * @param {GridTable} table The table.
 * @param {GridMove} direction Where to go.
 * @param {GridMoveOptions} options Extend, jump and wrap.
 * @return {boolean} False when there was nowhere to go.
 */
const moveActiveCell = (
  table: GridTable,
  direction: GridMove,
  { extend = false, jump = false, wrap = false }: GridMoveOptions = {},
): boolean => {
  const rows = table.getRowModel().rows;
  const columns = table.getGridColumns();
  if (!rows.length || !columns.length) {
    return false;
  }
  const active = last(table.atoms.cellSelection.get());
  const isExtending = extend && table.options.gridSelectionMode !== "cell";
  const fromRowIndex = active
    ? table
        .getGridRowIndexes()
        .get(isExtending ? active.focusRowId : active.anchorRowId)
    : undefined;
  const fromColumnIndex = active
    ? table
        .getGridColumnIndexes()
        .get(isExtending ? active.focusColumnId : active.anchorColumnId)
    : undefined;
  if (fromRowIndex === undefined || fromColumnIndex === undefined) {
    // Nothing selected, or the selection points at a row or column that is gone (another page): start over.
    table.selectGridCell(rows[0].id, columns[0].id);
    return true;
  }

  const lastRowIndex = rows.length - 1;
  const lastColumnIndex = columns.length - 1;
  const delta = MOVE_DELTAS[direction];
  let rowIndex =
    jump && delta.rows
      ? delta.rows < 0
        ? 0
        : lastRowIndex
      : fromRowIndex + delta.rows;
  let columnIndex =
    jump && delta.columns
      ? delta.columns < 0
        ? 0
        : lastColumnIndex
      : fromColumnIndex + delta.columns;
  if (wrap && columnIndex < 0 && rowIndex > 0) {
    columnIndex = lastColumnIndex;
    rowIndex -= 1;
  } else if (wrap && columnIndex > lastColumnIndex && rowIndex < lastRowIndex) {
    columnIndex = 0;
    rowIndex += 1;
  }
  if (
    rowIndex < 0 ||
    rowIndex > lastRowIndex ||
    columnIndex < 0 ||
    columnIndex > lastColumnIndex
  ) {
    return false;
  }

  const target = {
    rowId: rows[rowIndex].id,
    columnId: columns[columnIndex].id,
  };
  if (!isExtending) {
    table.selectGridCell(target.rowId, target.columnId);
    return true;
  }
  batch(() => {
    table.extendCellSelectionTo(target.rowId, target.columnId);
    // The selection mode may have pulled the focus corner back (single column); reveal where it actually is.
    const constrained = last(table.atoms.cellSelection.get());
    table.requestGridFocus(
      constrained
        ? { rowId: constrained.focusRowId, columnId: constrained.focusColumnId }
        : target,
    );
  });
  return true;
};

const moveActiveCellByRows = (table: GridTable, count: number): void => {
  const active = table.getActiveCell();
  const rows = table.getRowModel().rows;
  const rowIndex = active
    ? table.getGridRowIndexes().get(active.rowId)
    : undefined;
  if (!active || rowIndex === undefined) {
    return;
  }
  const targetIndex = Math.min(rows.length - 1, Math.max(0, rowIndex + count));
  table.selectGridCell(rows[targetIndex].id, active.columnId);
};

const moveActiveCellToEdge = (
  table: GridTable,
  edge: "start" | "end",
  jump: boolean,
): void => {
  const active = table.getActiveCell();
  const rows = table.getRowModel().rows;
  const columns = table.getGridColumns();
  if (!active || !rows.length || !columns.length) {
    return;
  }
  const rowId = jump
    ? (edge === "start" ? rows[0] : rows[rows.length - 1]).id
    : active.rowId;
  const columnId = (edge === "start" ? columns[0] : columns[columns.length - 1])
    .id;
  table.selectGridCell(rowId, columnId);
};

const collapseCellSelection = (table: GridTable): boolean => {
  const bounds = table.getActiveCellBounds();
  const active = table.getActiveCell();
  const isSingleCell =
    !!bounds &&
    bounds.minRowIndex === bounds.maxRowIndex &&
    bounds.minColumnIndex === bounds.maxColumnIndex;
  if (!active || !bounds || isSingleCell) {
    return false;
  }
  table.selectGridCell(active.rowId, active.columnId);
  return true;
};

/**
 * `onCellSelectionChange` default: TanStack's state updater with the selection mode applied in the same write, so its
 * own pointer handlers obey the mode too.
 *
 * @param {GridTable} table The table.
 * @return {(updater: Updater<CellSelectionState>) => void} The handler.
 */
const makeConstrainedCellSelectionUpdater = (
  table: GridTable,
): ((updater: Updater<CellSelectionState>) => void) => {
  const setCellSelection = makeStateUpdater("cellSelection", table);
  return (updater) => {
    setCellSelection((old: CellSelectionState) =>
      constrainCellSelection(
        functionalUpdate(updater, old),
        table.options.gridSelectionMode ?? "range",
      ),
    );
  };
};

/**
 * Spreadsheet navigation on top of `cellSelectionFeature` (register it after that feature): the selection mode, keyboard
 * moves, and the focus intent the grid acts on. Selection itself stays TanStack's — this only constrains and moves it.
 */
export const gridNavigationFeature: TableFeature = {
  getInitialState: (initialState) => ({
    gridFocus: { token: 0, reveal: null, openEditor: false, released: false },
    ...initialState,
  }),

  getDefaultTableOptions: (table) => ({
    gridSelectionMode: "range",
    onGridFocusChange: makeStateUpdater("gridFocus", table),
    onCellSelectionChange: makeConstrainedCellSelectionUpdater(
      asGridTable(table),
    ),
    // One rectangle at a time, and every edit replaces `data`: the selection must survive that.
    enableMultiCellRangeSelection: false,
    autoResetCellSelection: false,
  }),

  constructTableAPIs: (table) => {
    const grid = asGridTable(table);
    assignTableAPIs("gridNavigationFeature", table, {
      table_getGridColumns: {
        fn: () => [
          ...grid.getStartVisibleLeafColumns(),
          ...grid.getCenterVisibleLeafColumns(),
          ...grid.getEndVisibleLeafColumns(),
        ],
        memoDeps: () => [
          grid.atoms.columnPinning.get(),
          grid.atoms.columnVisibility.get(),
          grid.atoms.columnOrder.get(),
          grid.options.columns,
        ],
      },
      table_getGridRowIndexes: {
        fn: () => toIndexMap(grid.getRowModel().rows),
        memoDeps: () => [grid.getRowModel()],
      },
      table_getGridColumnIndexes: {
        fn: () => toIndexMap(grid.getGridColumns()),
        memoDeps: () => [grid.getGridColumns()],
      },
      table_getActiveCell: { fn: () => getActiveCell(grid) },
      table_getActiveCellBounds: {
        fn: () => grid.getCellSelectionBounds()[0] ?? null,
      },
      table_getIsCellInActiveRange: {
        fn: (rowId: string, columnId: string) =>
          getIsCellInActiveRange(grid, rowId, columnId),
      },
      table_selectGridCell: {
        fn: (rowId: string, columnId: string) =>
          selectGridCell(grid, rowId, columnId),
      },
      table_moveActiveCell: {
        fn: (direction: GridMove, options?: GridMoveOptions) =>
          moveActiveCell(grid, direction, options),
      },
      table_moveActiveCellByRows: {
        fn: (count: number) => moveActiveCellByRows(grid, count),
      },
      table_moveActiveCellToEdge: {
        fn: (edge: "start" | "end", jump: boolean) =>
          moveActiveCellToEdge(grid, edge, jump),
      },
      table_extendCellSelectionTo: {
        fn: (rowId: string, columnId: string) =>
          extendCellSelectionTo(grid, rowId, columnId),
      },
      table_collapseCellSelection: { fn: () => collapseCellSelection(grid) },
      table_requestGridFocus: {
        fn: (
          target?: GridCellCoordinates | null,
          options?: { openEditor?: boolean },
        ) => requestGridFocus(grid, target, options),
      },
      table_releaseGridFocus: { fn: () => releaseGridFocus(grid) },
    });
  },
};
