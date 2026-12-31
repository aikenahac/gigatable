import type { ReadonlyAtom } from "@tanstack/react-store";
import { createAtom } from "@tanstack/react-store";
import type { RowData, TableState } from "@tanstack/react-table";
import type { GridFillMode } from "../features/grid-fill-feature";
import { getFillTargetBounds } from "../features/grid-fill-feature";
import type {
  GigatableColumn,
  GigatableFeatures,
  GigatableRow,
  GigatableTable,
} from "../gigatable-features";

/**
 * Everything one row needs to draw selection, editing, fill and flash, as primitives. Rows subscribe to the table store
 * with this selector and a shallow compare, so a selection change re-renders only the rows whose slice changed — a drag
 * across 1000 rows touches two or three rows per step.
 */
export interface RowInteractionState {
  activeColumnId: string | null;
  /** The cell with `tabIndex=0`: the active cell, or the first cell while no rendered row holds it. */
  tabStopColumnId: string | null;
  editingColumnId: string | null;
  editingSession: number;
  rangeMin: number;
  rangeMax: number;
  fillHandleColumn: number;
  fillMin: number;
  fillMax: number;
  fillValue: unknown;
  flashMin: number;
  flashMax: number;
  flashFading: boolean;
}

export const IDLE_ROW_STATE: RowInteractionState = Object.freeze({
  activeColumnId: null,
  tabStopColumnId: null,
  editingColumnId: null,
  editingSession: 0,
  rangeMin: -1,
  rangeMax: -1,
  fillHandleColumn: -1,
  fillMin: -1,
  fillMax: -1,
  fillValue: undefined,
  flashMin: -1,
  flashMax: -1,
  flashFading: false,
});

/** The state slices rows draw from. Layout, sizing and sorting changes never reach the row selectors. */
export type RowInteractionSource = Pick<
  TableState<GigatableFeatures>,
  "cellSelection" | "gridEditing" | "gridFill" | "gridFlash"
>;

/**
 * A derived atom of the slices rows draw from, built the way `table.store` is derived from every slice.
 *
 * @param {GigatableTable<TData>} table The table.
 * @return {ReadonlyAtom<RowInteractionSource>} The atom.
 */
export const createRowInteractionAtom = <TData extends RowData>(
  table: GigatableTable<TData>,
): ReadonlyAtom<RowInteractionSource> =>
  createAtom(() => ({
    cellSelection: table.atoms.cellSelection.get(),
    gridEditing: table.atoms.gridEditing.get(),
    gridFill: table.atoms.gridFill.get(),
    gridFlash: table.atoms.gridFlash.get(),
  }));

interface ComputeRowStateInput<TData extends RowData> {
  table: GigatableTable<TData>;
  state: RowInteractionSource;
  fillMode: GridFillMode;
  row: GigatableRow<TData>;
  rowIndex: number;
  columns: Array<GigatableColumn<TData>>;
  isFallbackTabStop: boolean;
}

export const computeRowState = <TData extends RowData>({
  table,
  state,
  fillMode,
  row,
  rowIndex,
  columns,
  isFallbackTabStop,
}: ComputeRowStateInput<TData>): RowInteractionState => {
  const active = state.cellSelection[state.cellSelection.length - 1];
  const bounds = table.getActiveCellBounds();
  const isActiveRow = active?.anchorRowId === row.id;
  const inRange =
    !!bounds &&
    rowIndex >= bounds.minRowIndex &&
    rowIndex <= bounds.maxRowIndex;
  const editing =
    state.gridEditing?.rowId === row.id ? state.gridEditing : null;
  const fill = state.gridFill;
  const fillTarget = fill ? getFillTargetBounds(fill) : null;
  const inFill =
    !!fillTarget &&
    rowIndex >= fillTarget.minRowIndex &&
    rowIndex <= fillTarget.maxRowIndex;
  const flash = state.gridFlash;
  const inFlash =
    !!flash && rowIndex >= flash.minRowIndex && rowIndex <= flash.maxRowIndex;

  let fillHandleColumn = -1;
  if (
    fillMode !== "none" &&
    bounds &&
    active &&
    !state.gridEditing &&
    !fill &&
    rowIndex === bounds.maxRowIndex
  ) {
    const columnIndex = columns.findIndex(
      (column) => column.id === active.anchorColumnId,
    );
    const column = columns[columnIndex];
    if (
      column &&
      table.getCanFillColumn(column.id) &&
      row.getAllCellsByColumnId()[column.id]?.getCanEdit()
    ) {
      fillHandleColumn = columnIndex;
    }
  }

  const tabStopColumnId = isActiveRow
    ? active.anchorColumnId
    : isFallbackTabStop
      ? (columns[0]?.id ?? null)
      : null;

  if (
    !isActiveRow &&
    !tabStopColumnId &&
    !inRange &&
    !editing &&
    !inFill &&
    !inFlash &&
    fillHandleColumn < 0
  ) {
    return IDLE_ROW_STATE;
  }

  return {
    activeColumnId: isActiveRow ? active.anchorColumnId : null,
    tabStopColumnId,
    editingColumnId: editing?.columnId ?? null,
    editingSession: editing?.session ?? 0,
    rangeMin: inRange ? bounds.minColumnIndex : -1,
    rangeMax: inRange ? bounds.maxColumnIndex : -1,
    fillHandleColumn,
    fillMin: inFill ? fillTarget.minColumnIndex : -1,
    fillMax: inFill ? fillTarget.maxColumnIndex : -1,
    fillValue: inFill ? table.getCellFillValue() : undefined,
    flashMin: inFlash ? flash.minColumnIndex : -1,
    flashMax: inFlash ? flash.maxColumnIndex : -1,
    flashFading: inFlash && flash.fading,
  };
};
