import type {
  CellData,
  CellSelectionBounds,
  Column,
  RowData,
  TableFeature,
  TableFeatures,
} from "@tanstack/react-table";
import { assignTableAPIs } from "@tanstack/react-table";
import type { GigatableFeatures } from "../gigatable-features";
import { parseTsv, serializeTsv } from "../tsv";
import type { ColumnDef_GridEditing } from "./grid-editing-feature";
import type { CellChange, GridCellWrite, GridTable } from "./grid-shared";
import { asGridTable, getBoundsAxes, last } from "./grid-shared";

/** `sequential`: pasted columns map onto the columns right of the active cell. `column-aware`: a grid copy pastes back into the columns it came from. */
export type GridPasteMode = "sequential" | "column-aware";

export interface TableOptions_GridClipboard {
  /** Ctrl/Cmd+V and the context menu's Paste write cells. Default false. */
  enableCellPaste?: boolean;
  /** Delete/Backspace and cut clear the selected cells. Default false. */
  enableCellClear?: boolean;
  /** Default `column-aware`. */
  cellPasteMode?: GridPasteMode;
}

export interface ColumnDef_GridClipboard<TData extends RowData = RowData> {
  /** A multi-row paste can share a lookup across rows without retaining stale data between pastes. */
  createPasteParser?: () => NonNullable<
    ColumnDef_GridEditing<RowData>["parseValue"]
  >;
  /** Serializes the value for the clipboard. Default: `String(value ?? '')`. */
  formatCopyValue?: (value: unknown) => string;
  /** The value Delete, Backspace and cut write to a cell of this column. Default: `null`. */
  getClearedValue?: (row: TData) => unknown;
}

export interface Table_GridClipboard<TData extends RowData> {
  /** TSV of the active range (or the active cell), remembered for column-aware paste. */
  copyCellSelection: () => string | null;
  /** Pastes TSV from the active cell; a smaller block repeats to fill a larger selection (Excel's paste-repeat). */
  pasteCellText: (text: string) => Array<CellChange<TData>>;
  /** Clears every editable cell in the active range. */
  clearCellSelection: () => Array<CellChange<TData>>;
  /**
   * The last grid copy, so pasting it back can target the columns it came from and keep the copied texts as they were
   * (TSV escaping adds quotes and formula apostrophes that a parse would not take off).
   *
   * @internal
   */
  _gridCopyBuffer: {
    text: string;
    columnIds: Array<string>;
    values: Array<Array<string>>;
  } | null;
}

// Declaration merging must repeat TanStack's type parameters, used or not.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "@tanstack/react-table" {
  interface Plugins {
    gridClipboardFeature: TableFeature;
  }
  interface TableOptions_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridClipboardFeature: TableOptions_GridClipboard;
  }
  interface ColumnDef_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
    TValue extends CellData,
  > {
    gridClipboardFeature: ColumnDef_GridClipboard<TData>;
  }
  interface Table_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridClipboardFeature: Table_GridClipboard<TData>;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

const formatCopyValue = (
  column: Column<GigatableFeatures, RowData, unknown>,
  value: unknown,
): string =>
  column.columnDef.formatCopyValue
    ? column.columnDef.formatCopyValue(value)
    : String(value ?? "");

const copyCellSelection = (table: GridTable): string | null => {
  const bounds = table.getActiveCellBounds();
  if (!bounds) {
    return null;
  }
  const { rows, columns } = getBoundsAxes(table, bounds);
  const values: Array<Array<string>> = new Array(rows.length);
  for (let rowOffset = 0; rowOffset < rows.length; rowOffset++) {
    const row = rows[rowOffset];
    const texts: Array<string> = new Array(columns.length);
    for (let columnOffset = 0; columnOffset < columns.length; columnOffset++) {
      const column = columns[columnOffset];
      texts[columnOffset] = formatCopyValue(column, row.getValue(column.id));
    }
    values[rowOffset] = texts;
  }
  const text = serializeTsv(values);
  table._gridCopyBuffer = {
    text,
    columnIds: columns.map((column) => column.id),
    values,
  };
  return text;
};

/**
 * How many rows and columns a paste covers. A block smaller than the selection repeats to fill it, as in Excel.
 *
 * @param {Array<Array<string>>} block The parsed clipboard.
 * @param {CellSelectionBounds} bounds The active range.
 * @return {{ rowCount: number; columnCount: number; repeats: boolean }} The pasted area.
 */
export const getPasteArea = (
  block: Array<Array<string>>,
  bounds: CellSelectionBounds,
): { rowCount: number; columnCount: number; repeats: boolean } => {
  const blockRows = block.length;
  let blockColumns = 0;
  for (let index = 0; index < block.length; index++) {
    blockColumns = Math.max(blockColumns, block[index].length);
  }
  const selectedRows = bounds.maxRowIndex - bounds.minRowIndex + 1;
  const selectedColumns = bounds.maxColumnIndex - bounds.minColumnIndex + 1;
  const repeats = selectedRows > blockRows || selectedColumns > blockColumns;
  return {
    rowCount: repeats ? Math.max(selectedRows, blockRows) : blockRows,
    columnCount: repeats
      ? Math.max(selectedColumns, blockColumns)
      : blockColumns,
    repeats,
  };
};

/** Pasting this grid's own last copy back (column-aware mode) targets the columns it came from; anything else goes left to right from the active cell. */
const getPasteColumnIds = (
  table: GridTable,
  text: string,
  bounds: CellSelectionBounds,
  columnCount: number,
  repeats: boolean,
): Array<string> => {
  const copied = table._gridCopyBuffer;
  if (
    !repeats &&
    copied?.text === text &&
    table.options.cellPasteMode !== "sequential"
  ) {
    return copied.columnIds;
  }
  return table
    .getGridColumns()
    .slice(bounds.minColumnIndex, bounds.minColumnIndex + columnCount)
    .map((column) => column.id);
};

const pasteCellText = (table: GridTable, text: string): Array<CellChange> => {
  const bounds = table.getActiveCellBounds();
  if (!table.options.enableCellPaste || !text || !bounds) {
    return [];
  }
  const normalizedText = text.replace(/\r\n?/g, "\n");
  const copied = table._gridCopyBuffer;
  const block =
    copied?.text === normalizedText ? copied.values : parseTsv(normalizedText);
  const { rowCount, columnCount, repeats } = getPasteArea(block, bounds);
  const columnIds = getPasteColumnIds(
    table,
    normalizedText,
    bounds,
    columnCount,
    repeats,
  );
  const rows = table
    .getRowModel()
    .rows.slice(bounds.minRowIndex, bounds.minRowIndex + rowCount);

  const parsers = columnIds.map((columnId) => {
    const column = table.getColumn(columnId)?.columnDef;

    if (rows.length > 1 && column?.createPasteParser) {
      return column.createPasteParser();
    }
    // Like typing: without a `parseValue`, the editor's own text parser applies, so a paste into a `numberEditor()`
    // column stores numbers rather than their text.
    return column?.parseValue ?? column?.editor?.parseText;
  });

  const writes: Array<GridCellWrite> = [];
  for (let rowOffset = 0; rowOffset < rows.length; rowOffset++) {
    const row = rows[rowOffset];
    const source = block[rowOffset % block.length];
    for (
      let columnOffset = 0;
      columnOffset < columnIds.length;
      columnOffset++
    ) {
      const cellText = source[columnOffset % source.length] ?? "";
      const parseValue = parsers[columnOffset];
      const value = parseValue ? parseValue(cellText, row.original) : cellText;
      if (value !== undefined) {
        writes.push({
          rowId: row.id,
          columnId: columnIds[columnOffset],
          value,
        });
      }
    }
  }

  const changes = table.writeCells(writes, "paste");
  const firstRow = rows[0];
  const lastRow = last(rows);
  if (changes.length && firstRow && lastRow) {
    const gridColumns = table.getGridColumns();
    const columnIndexes = table.getGridColumnIndexes();
    let minColumnIndex = Infinity;
    let maxColumnIndex = -Infinity;
    for (let index = 0; index < columnIds.length; index++) {
      const columnIndex = columnIndexes.get(columnIds[index]);
      if (columnIndex !== undefined) {
        minColumnIndex = Math.min(minColumnIndex, columnIndex);
        maxColumnIndex = Math.max(maxColumnIndex, columnIndex);
      }
    }
    if (maxColumnIndex >= 0) {
      // The pasted block ends up selected, as in a spreadsheet, so it can be copied, cleared or filled right away.
      table.selectCellRange({
        anchorRowId: firstRow.id,
        anchorColumnId: gridColumns[minColumnIndex].id,
        focusRowId: lastRow.id,
        focusColumnId: gridColumns[maxColumnIndex].id,
      });
      table.flashCells({
        minRowIndex: bounds.minRowIndex,
        maxRowIndex: bounds.minRowIndex + rows.length - 1,
        minColumnIndex,
        maxColumnIndex,
      });
    }
  }
  return changes;
};

const clearCellSelection = (table: GridTable): Array<CellChange> => {
  const bounds = table.getActiveCellBounds();
  if (!table.options.enableCellClear || !bounds) {
    return [];
  }
  const { rows, columns } = getBoundsAxes(table, bounds);
  const editableColumns = columns.filter((column) => !!column.columnDef.editor);
  const writes: Array<GridCellWrite> = [];
  for (let rowOffset = 0; rowOffset < rows.length; rowOffset++) {
    const row = rows[rowOffset];
    for (
      let columnOffset = 0;
      columnOffset < editableColumns.length;
      columnOffset++
    ) {
      const column = editableColumns[columnOffset];
      const { getClearedValue } = column.columnDef;
      writes.push({
        rowId: row.id,
        columnId: column.id,
        value: getClearedValue ? getClearedValue(row.original) : null,
      });
    }
  }
  return table.writeCells(writes, "clear");
};

/**
 * Copy, paste and clear for the active range, as Excel/Sheets-compatible TSV. Pasted text goes through each column's
 * `parseValue` or its batch parser, and everything is written with `writeCells`. Needs `gridEditingFeature`.
 */
export const gridClipboardFeature: TableFeature = {
  getDefaultTableOptions: () => ({
    enableCellPaste: false,
    enableCellClear: false,
    cellPasteMode: "column-aware",
  }),

  initTableInstanceData: (table) => {
    asGridTable(table)._gridCopyBuffer = null;
  },

  constructTableAPIs: (table) => {
    const grid = asGridTable(table);
    assignTableAPIs("gridClipboardFeature", table, {
      table_copyCellSelection: { fn: () => copyCellSelection(grid) },
      table_pasteCellText: { fn: (text: string) => pasteCellText(grid, text) },
      table_clearCellSelection: { fn: () => clearCellSelection(grid) },
    });
  },
};
