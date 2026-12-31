import type { GridEditStart, GridEditTrigger } from "./features/grid-shared";
import { useGridCellActionsContext } from "./grid/grid-contexts";

/** What a column's cell renderer can do from inside its cell. */
export interface GigatableCellActions {
  /** Opens the column's editor, e.g. from a button in the cell. */
  edit: (trigger?: GridEditTrigger, start?: GridEditStart) => void;
  /** Writes `value` to the cell without opening the editor (e.g. a clear button), recorded for undo like an edit. */
  write: (value: unknown) => void;
}

/**
 * Actions of the cell being rendered, for cell renderers with their own controls. Null outside a Gigatable, so such
 * cells can still render elsewhere. Reads no grid state, so it re-renders nothing.
 *
 * @return {GigatableCellActions | null} The cell's actions.
 */
export const useGigatableCellActions = (): GigatableCellActions | null => {
  const cell = useGridCellActionsContext();
  if (!cell) {
    return null;
  }
  return {
    edit: (trigger = "api", start) => {
      cell.startCellEditing(cell.rowId, cell.columnId, trigger, start);
    },
    write: (value) => {
      cell.writeCells(
        [{ rowId: cell.rowId, columnId: cell.columnId, value }],
        "edit",
      );
    },
  };
};
