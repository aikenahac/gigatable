import { batch } from "@tanstack/react-store";
import type {
  CellData,
  OnChangeFn,
  RowData,
  TableFeature,
  TableFeatures,
} from "@tanstack/react-table";
import { assignTableAPIs, makeStateUpdater } from "@tanstack/react-table";
import type { GridBounds, GridTable } from "./grid-shared";
import type { GridCellWrite } from "./grid-shared";
import { asGridTable, getBoundsAxes } from "./grid-shared";

export type GridFillMode = "none" | "vertical" | "horizontal" | "both";

type GridFillDirection = "vertical" | "horizontal";

/** A fill-handle drag, in display indexes. The direction locks on the first cell crossed. */
export interface GridFillState {
  columnIndex: number;
  topRowIndex: number;
  bottomRowIndex: number;
  direction: GridFillDirection | null;
  hoverRowIndex: number;
  hoverColumnIndex: number;
}

export interface TableState_GridFill {
  gridFill: GridFillState | null;
}

export interface TableOptions_GridFill {
  /** Default `none`. */
  cellFillMode?: GridFillMode;
  onGridFillChange?: OnChangeFn<GridFillState | null>;
}

export interface ColumnDef_GridFill {
  /** Whether the fill handle may write this column. Default: true for editable columns. */
  enableCellFill?: boolean;
  /** Text shown in cells covered by a fill drag. Default: `String(value)`. */
  formatFillPreview?: (value: unknown) => string;
}

export interface Table_GridFill {
  /** Starts a drag from the active range's bottom cell. Returns false when fill is off. */
  startCellFill: () => boolean;
  /** Tracks the cell under the pointer. */
  updateCellFill: (rowIndex: number, columnIndex: number) => void;
  /** Writes the fill and selects what it covered. */
  endCellFill: () => void;
  getCanFillColumn: (columnId: string) => boolean;
  /** The value the current drag would write. */
  getCellFillValue: () => unknown;
}

// Declaration merging must repeat TanStack's type parameters, used or not.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "@tanstack/react-table" {
  interface Plugins {
    gridFillFeature: TableFeature;
  }
  interface TableState_FeatureMap {
    gridFillFeature: TableState_GridFill;
  }
  interface TableOptions_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridFillFeature: TableOptions_GridFill;
  }
  interface ColumnDef_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
    TValue extends CellData,
  > {
    gridFillFeature: ColumnDef_GridFill;
  }
  interface Table_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridFillFeature: Table_GridFill;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

const isFillingDown = (fill: GridFillState): boolean =>
  fill.direction === "vertical" && fill.hoverRowIndex > fill.bottomRowIndex;

/**
 * Bounds a fill would write. Down: from the row after the selection's top to the pointer (the top row's value is copied
 * over the rest of the selection too). Up: from the pointer to the row above the selection's bottom. Sideways: the cells
 * between the bottom cell and the pointer.
 *
 * @param {GridFillState} fill The drag.
 * @return {GridBounds | null} The target, or null while nothing would change.
 */
export const getFillTargetBounds = (fill: GridFillState): GridBounds | null => {
  if (
    fill.direction === "vertical" &&
    fill.hoverRowIndex !== fill.bottomRowIndex
  ) {
    const down = isFillingDown(fill);
    return {
      minRowIndex: down ? fill.topRowIndex + 1 : fill.hoverRowIndex,
      maxRowIndex: down ? fill.hoverRowIndex : fill.bottomRowIndex - 1,
      minColumnIndex: fill.columnIndex,
      maxColumnIndex: fill.columnIndex,
    };
  }
  if (
    fill.direction === "horizontal" &&
    fill.hoverColumnIndex !== fill.columnIndex
  ) {
    const right = fill.hoverColumnIndex > fill.columnIndex;
    return {
      minRowIndex: fill.bottomRowIndex,
      maxRowIndex: fill.bottomRowIndex,
      minColumnIndex: right ? fill.columnIndex + 1 : fill.hoverColumnIndex,
      maxColumnIndex: right ? fill.hoverColumnIndex : fill.columnIndex - 1,
    };
  }
  return null;
};

const getFillValue = (table: GridTable, fill: GridFillState): unknown => {
  const row =
    table.getRowModel().rows[
      isFillingDown(fill) ? fill.topRowIndex : fill.bottomRowIndex
    ];
  const column = table.getGridColumns()[fill.columnIndex];
  return row && column ? row.getValue(column.id) : undefined;
};

const getCanFillColumn = (table: GridTable, columnId: string): boolean => {
  const columnDef = table.getColumn(columnId)?.columnDef;
  return !!columnDef?.editor && columnDef.enableCellFill !== false;
};

const startCellFill = (table: GridTable): boolean => {
  const bounds = table.getActiveCellBounds();
  const active = table.getActiveCell();
  const columnIndex = active
    ? table.getGridColumnIndexes().get(active.columnId)
    : undefined;
  if (
    !bounds ||
    !active ||
    columnIndex === undefined ||
    (table.options.cellFillMode ?? "none") === "none" ||
    !getCanFillColumn(table, active.columnId)
  ) {
    return false;
  }
  table.options.onGridFillChange?.({
    columnIndex,
    topRowIndex: bounds.minRowIndex,
    bottomRowIndex: bounds.maxRowIndex,
    direction: null,
    hoverRowIndex: bounds.maxRowIndex,
    hoverColumnIndex: columnIndex,
  });
  return true;
};

/**
 * The drag's direction: locked once chosen. A mode with one direction has it from the start; with both, the first cell
 * crossed picks it (one in the fill column → vertical, one in the source's last row → horizontal).
 */
const getFillDirection = (
  table: GridTable,
  fill: GridFillState,
  rowIndex: number,
  columnIndex: number,
): GridFillDirection | null => {
  const mode = table.options.cellFillMode ?? "none";
  if (fill.direction || mode === "none") {
    return fill.direction;
  }
  if (mode !== "both") {
    return mode;
  }
  if (columnIndex === fill.columnIndex && rowIndex !== fill.hoverRowIndex) {
    return "vertical";
  }
  if (columnIndex !== fill.columnIndex && rowIndex === fill.bottomRowIndex) {
    return "horizontal";
  }
  return null;
};

/**
 * Follows the pointer along the drag's direction only, like a spreadsheet: dragging down fills by the row under the
 * pointer whichever column it is over (the fill handle sits on the column's edge, so a straight drag often runs
 * alongside the column rather than inside it).
 */
const updateCellFill = (
  table: GridTable,
  rowIndex: number,
  columnIndex: number,
): void => {
  const fill = table.atoms.gridFill.get();
  if (!fill) {
    return;
  }
  const direction = getFillDirection(table, fill, rowIndex, columnIndex);
  let next: GridFillState | null = null;
  if (direction === "vertical" && rowIndex !== fill.hoverRowIndex) {
    next = { ...fill, direction, hoverRowIndex: rowIndex };
  } else if (
    direction === "horizontal" &&
    columnIndex !== fill.hoverColumnIndex
  ) {
    next = { ...fill, direction, hoverColumnIndex: columnIndex };
  }
  if (next) {
    table.options.onGridFillChange?.(next);
  }
};

const endCellFill = (table: GridTable): void => {
  const fill = table.atoms.gridFill.get();
  if (!fill) {
    return;
  }
  const target = getFillTargetBounds(fill);
  batch(() => {
    table.options.onGridFillChange?.(null);
    if (!target) {
      return;
    }
    const value = getFillValue(table, fill);
    const axes = getBoundsAxes(table, target);
    const fillColumns = axes.columns.filter((column) =>
      getCanFillColumn(table, column.id),
    );
    const writes: Array<GridCellWrite> = [];
    for (let rowOffset = 0; rowOffset < axes.rows.length; rowOffset++) {
      for (
        let columnOffset = 0;
        columnOffset < fillColumns.length;
        columnOffset++
      ) {
        writes.push({
          rowId: axes.rows[rowOffset].id,
          columnId: fillColumns[columnOffset].id,
          value,
        });
      }
    }
    const changes = table.writeCells(writes, "fill");

    // Select the source cell and everything the fill covered.
    const rows = table.getRowModel().rows;
    const columns = table.getGridColumns();
    table.selectCellRange({
      anchorRowId: rows[Math.min(target.minRowIndex, fill.topRowIndex)].id,
      anchorColumnId:
        columns[Math.min(target.minColumnIndex, fill.columnIndex)].id,
      focusRowId: rows[Math.max(target.maxRowIndex, fill.bottomRowIndex)].id,
      focusColumnId:
        columns[Math.max(target.maxColumnIndex, fill.columnIndex)].id,
    });
    table.requestGridFocus();
    if (changes.length) {
      table.flashCells(target);
    }
  });
};

/**
 * Excel-style fill handle: drag the active range's corner to copy its value down, up or sideways. The drag is table
 * state (cells render the preview from it); the write goes through `writeCells`. Needs `gridEditingFeature`.
 */
export const gridFillFeature: TableFeature = {
  getInitialState: (initialState) => ({
    gridFill: null,
    ...initialState,
  }),

  getDefaultTableOptions: (table) => ({
    cellFillMode: "none",
    onGridFillChange: makeStateUpdater("gridFill", table),
  }),

  constructTableAPIs: (table) => {
    const grid = asGridTable(table);
    assignTableAPIs("gridFillFeature", table, {
      table_startCellFill: { fn: () => startCellFill(grid) },
      table_updateCellFill: {
        fn: (rowIndex: number, columnIndex: number) =>
          updateCellFill(grid, rowIndex, columnIndex),
      },
      table_endCellFill: { fn: () => endCellFill(grid) },
      table_getCanFillColumn: {
        fn: (columnId: string) => getCanFillColumn(grid, columnId),
      },
      table_getCellFillValue: {
        fn: () => {
          const fill = grid.atoms.gridFill.get();
          return fill ? getFillValue(grid, fill) : undefined;
        },
      },
    });
  },
};
