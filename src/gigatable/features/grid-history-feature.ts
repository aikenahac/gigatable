import type {
  OnChangeFn,
  RowData,
  TableFeature,
  TableFeatures,
} from "@tanstack/react-table";
import { assignTableAPIs, makeStateUpdater } from "@tanstack/react-table";
import type { CellChange, GridTable, RecordedCellChange } from "./grid-shared";
import { asGridTable, last } from "./grid-shared";

export interface GridHistoryState {
  /** Batches of changes, oldest first. One batch is one edit, paste, fill or clear. */
  past: Array<Array<RecordedCellChange>>;
  future: Array<Array<RecordedCellChange>>;
}

export interface TableState_GridHistory {
  gridHistory: GridHistoryState;
}

export interface TableOptions_GridHistory {
  /** Undo depth. Default 30; 0 turns undo off. */
  gridHistoryLimit?: number;
  onGridHistoryChange?: OnChangeFn<GridHistoryState>;
}

export interface Table_GridHistory {
  /** Undoes the last batch by replaying its inverse through `onCellsChange` (source `undo`). */
  undoCellChanges: () => void;
  /** Re-applies the last undone batch through `onCellsChange` (source `redo`). */
  redoCellChanges: () => void;
  /** Called by `writeCells`; keeps ids and values only and starts a new branch of history. */
  recordCellChanges: (changes: Array<CellChange>) => void;
  /** Forgets every undo and redo step, e.g. after the data was replaced. */
  clearCellHistory: () => void;
  getCanUndoCellChanges: () => boolean;
  getCanRedoCellChanges: () => boolean;
}

// Declaration merging must repeat TanStack's type parameters, used or not.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "@tanstack/react-table" {
  interface Plugins {
    gridHistoryFeature: TableFeature;
  }
  interface TableState_FeatureMap {
    gridHistoryFeature: TableState_GridHistory;
  }
  interface TableOptions_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridHistoryFeature: TableOptions_GridHistory;
  }
  interface Table_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridHistoryFeature: Table_GridHistory;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

export const DEFAULT_GRID_HISTORY_LIMIT = 30;

const recordCellChanges = (
  table: GridTable,
  changes: Array<CellChange>,
): void => {
  const limit = table.options.gridHistoryLimit ?? DEFAULT_GRID_HISTORY_LIMIT;
  if (limit <= 0) {
    return;
  }
  const recorded = changes.map(({ rowId, columnId, oldValue, newValue }) => ({
    rowId,
    columnId,
    oldValue,
    newValue,
  }));
  table.options.onGridHistoryChange?.((history) => ({
    past: [...history.past, recorded].slice(-limit),
    future: [],
  }));
};

const invert = (batch: Array<RecordedCellChange>): Array<RecordedCellChange> =>
  batch.map((change) => ({
    ...change,
    oldValue: change.newValue,
    newValue: change.oldValue,
  }));

/**
 * Undoes the newest batch that still applies. A batch whose rows are gone or whose cells changed since (another page, an
 * editor that saved by itself) can't be undone or redone any more, so it is dropped instead of making Ctrl+Z do nothing.
 */
const undoCellChanges = (table: GridTable): void => {
  let { past, future } = table.atoms.gridHistory.get();
  for (let batch = last(past); batch; batch = last(past)) {
    past = past.slice(0, -1);
    if (table.replayCellChanges(invert(batch), "undo")) {
      future = [batch, ...future];
      break;
    }
  }
  table.options.onGridHistoryChange?.({ past, future });
};

/** Redoes the next undone batch that still applies, dropping the ones that no longer do (see `undoCellChanges`). */
const redoCellChanges = (table: GridTable): void => {
  let { past, future } = table.atoms.gridHistory.get();
  for (let next = future[0]; next; next = future[0]) {
    future = future.slice(1);
    if (table.replayCellChanges(next, "redo")) {
      past = [...past, next];
      break;
    }
  }
  table.options.onGridHistoryChange?.({ past, future });
};

/**
 * Undo/redo for cell writes. History lives outside `data`, so a refetch after a save does not lose it, and undo and redo
 * replay through `onCellsChange` like any other change — so they persist. Needs `gridEditingFeature`.
 */
export const gridHistoryFeature: TableFeature = {
  getInitialState: (initialState) => ({
    gridHistory: { past: [], future: [] },
    ...initialState,
  }),

  getDefaultTableOptions: (table) => ({
    onGridHistoryChange: makeStateUpdater("gridHistory", table),
  }),

  constructTableAPIs: (table) => {
    const grid = asGridTable(table);
    assignTableAPIs("gridHistoryFeature", table, {
      table_recordCellChanges: {
        fn: (changes: Array<CellChange>) => recordCellChanges(grid, changes),
      },
      table_undoCellChanges: { fn: () => undoCellChanges(grid) },
      table_redoCellChanges: { fn: () => redoCellChanges(grid) },
      table_clearCellHistory: {
        fn: () => grid.options.onGridHistoryChange?.({ past: [], future: [] }),
      },
      table_getCanUndoCellChanges: {
        fn: () => grid.atoms.gridHistory.get().past.length > 0,
      },
      table_getCanRedoCellChanges: {
        fn: () => grid.atoms.gridHistory.get().future.length > 0,
      },
    });
  },
};
