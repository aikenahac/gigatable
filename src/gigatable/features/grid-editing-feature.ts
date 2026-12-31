import { batch } from "@tanstack/react-store";
import type {
  Cell,
  CellData,
  OnChangeFn,
  RowData,
  TableFeature,
  TableFeatures,
} from "@tanstack/react-table";
import {
  assignPrototypeAPIs,
  assignTableAPIs,
  makeStateUpdater,
} from "@tanstack/react-table";
import type { GigatableFeatures } from "../gigatable-features";
import type {
  CellChange,
  CellChangeInfo,
  CellChangeSource,
  GridBounds,
  GridCellWrite,
  GridEditor,
  GridEditTrigger,
  GridMove,
  GridTable,
  RecordedCellChange,
  GridEditStart,
  GridTextRange,
} from "./grid-shared";
import { asGridTable, findGridRow } from "./grid-shared";

export interface GridEditingState {
  /** Increments per session, so a late commit from an editor that already closed is ignored. */
  session: number;
  rowId: string;
  columnId: string;
  initialInput: string | null;
  initialSelection: GridTextRange | null;
  trigger: GridEditTrigger;
}

/** Cells just written by a paste or fill: tinted while the selection stays on them, fading once it moves. */
export interface GridFlashState extends GridBounds {
  id: number;
  fading: boolean;
}

export interface TableState_GridEditing {
  gridEditing: GridEditingState | null;
  gridFlash: GridFlashState | null;
}

export interface TableOptions_GridEditing<TData extends RowData> {
  /**
   * Every edit, paste, fill, clear, undo and redo arrives here. The table never changes `data` itself: apply the
   * changes (for example with `applyCellChanges`) or persist them and let new data flow back in.
   */
  onCellsChange?: (
    changes: Array<CellChange<TData>>,
    info: CellChangeInfo,
  ) => void;
  /** An edit committed with Tab/Enter opens the destination cell's editor too. */
  autoEditOnNavigate?: boolean;
  /**
   * Tint the cells a paste or fill just wrote until the selection moves. Default true; turn it off when the consumer
   * highlights saved cells itself, so a write isn't confirmed twice.
   */
  flashWrittenCells?: boolean;
  onGridEditingChange?: OnChangeFn<GridEditingState | null>;
  onGridFlashChange?: OnChangeFn<GridFlashState | null>;
}

export interface ColumnDef_GridEditing<TData extends RowData> {
  /** Makes the column editable. Paste, fill and clear only write editable cells. */
  editor?: GridEditor<TData>;
  /** Per-row editability on top of `editor`, e.g. ineligible price cells. */
  canEditCell?: (row: TData) => boolean;
  /**
   * With `autoEditOnNavigate`, an edit committed with a move opens this column's editor on arrival. Default true. A
   * function decides per row, for columns whose cell is an input on some rows and a dialog on others.
   */
  opensOnNavigate?: boolean | ((row: TData) => boolean);
  /** Extra classes for a cell from its value and row, e.g. to tint values that aren't saved yet. */
  getCellClassName?: (context: {
    value: unknown;
    row: TData;
    rowId: string;
    columnId: string;
  }) => string | undefined;
  /** Turns typed or pasted text into the stored value. Return `undefined` to reject it. Default: the text. */
  parseValue?: (text: string, row: TData) => unknown;
}

export interface Cell_GridEditing {
  getCanEdit: () => boolean;
}

export interface Table_GridEditing<TData extends RowData> {
  getEditingCell: () => GridEditingState | null;
  /** Opens the active cell's editor for an edit streak arriving on it, unless its column passes over it (`opensOnNavigate`). */
  autoEditActiveCell: () => void;
  startCellEditing: (
    rowId: string,
    columnId: string,
    trigger?: GridEditTrigger,
    start?: GridEditStart,
  ) => boolean;
  /** Writes `value` and ends session `session`; `move` moves the selection afterwards (and may auto-open the next editor). */
  commitCellEdit: (session: number, value: unknown, move?: GridMove) => void;
  /** Ends session `session` for an editor that saved by itself. */
  finishCellEdit: (session: number, move?: GridMove) => void;
  cancelCellEdit: (session: number) => void;
  /** Tab / Shift+Tab: move across the row and wrap, continuing an auto-edit streak. */
  tabActiveCell: (backwards: boolean) => void;
  /** Pointer and Escape end an auto-edit streak. */
  endGridEditStreak: () => void;
  /** Applies writes to editable cells that changed, records them for undo and hands them to `onCellsChange`. */
  writeCells: (
    writes: ReadonlyArray<GridCellWrite>,
    source: CellChangeSource,
  ) => Array<CellChange<TData>>;
  /** Re-emits recorded changes (undo/redo) against the current rows. Returns whether any of them still applied. */
  replayCellChanges: (
    changes: ReadonlyArray<RecordedCellChange>,
    source: CellChangeSource,
  ) => boolean;
  flashCells: (bounds: GridBounds) => void;
  /**
   * Last edit session number; each session gets the next one, so a late commit from a closed editor is ignored.
   *
   * @internal
   */
  _gridEditSession: number;
  /**
   * Keeps an auto-edit Tab streak alive across columns that cannot be edited.
   *
   * @internal
   */
  _gridEditStreak: boolean;
  /** @internal */
  _gridFlashCleanup: (() => void) | null;
}

// Declaration merging must repeat TanStack's type parameters, used or not.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "@tanstack/react-table" {
  interface Plugins {
    gridEditingFeature: TableFeature;
  }
  interface TableState_FeatureMap {
    gridEditingFeature: TableState_GridEditing;
  }
  interface TableOptions_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridEditingFeature: TableOptions_GridEditing<TData>;
  }
  interface ColumnDef_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
    TValue extends CellData,
  > {
    gridEditingFeature: ColumnDef_GridEditing<TData>;
  }
  interface Cell_FeatureMap {
    gridEditingFeature: Cell_GridEditing;
  }
  interface Table_FeatureMap<
    TFeatures extends TableFeatures,
    TData extends RowData,
  > {
    gridEditingFeature: Table_GridEditing<TData>;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

type GridCell = Cell<GigatableFeatures, RowData, unknown>;

export const GRID_FLASH_FADE_MS = 600;

const stopFlash = (table: GridTable): void => {
  table._gridFlashCleanup?.();
  table._gridFlashCleanup = null;
};

const resetInstanceData = (table: GridTable): void => {
  stopFlash(table);
  table._gridEditSession = 0;
  table._gridEditStreak = false;
};

export const getIsCellEditable = (
  table: GridTable,
  rowId: string,
  columnId: string,
): boolean => {
  const row = findGridRow(table, rowId);
  const { editor, canEditCell } = table.getColumn(columnId)?.columnDef ?? {};
  if (!row || !editor) {
    return false;
  }
  return canEditCell ? canEditCell(row.original) : true;
};

/** Whether the cell has an editor to open: editable, and not a `value` column that only takes pasted and filled values. */
const getCanOpenCellEditor = (
  table: GridTable,
  rowId: string,
  columnId: string,
): boolean =>
  getIsCellEditable(table, rowId, columnId) &&
  table.getColumn(columnId)?.columnDef.editor?.kind !== "value";

const startCellEditing = (
  table: GridTable,
  rowId: string,
  columnId: string,
  trigger: GridEditTrigger = "api",
  start: GridEditStart = {},
): boolean => {
  if (!getCanOpenCellEditor(table, rowId, columnId)) {
    return false;
  }
  table._gridEditSession += 1;
  const session = table._gridEditSession;
  batch(() => {
    const active = table.getActiveCell();
    if (active?.rowId !== rowId || active.columnId !== columnId) {
      table.setFocusedCell(rowId, columnId);
    }
    table.options.onGridEditingChange?.({
      session,
      rowId,
      columnId,
      initialInput: start.initialInput ?? null,
      initialSelection: start.initialSelection ?? null,
      trigger,
    });
    // Scrolls the cell fully into view (its editor takes focus itself).
    table.requestGridFocus({ rowId, columnId });
  });
  return true;
};

/** Opens the active cell's editor when an edit streak arrives on it, unless its column passes over it (`opensOnNavigate`). */
const autoEditActiveCell = (table: GridTable): void => {
  const active = table.getActiveCell();
  const columnDef = active
    ? table.getColumn(active.columnId)?.columnDef
    : undefined;
  const row = active ? findGridRow(table, active.rowId) : undefined;
  if (!active || !columnDef?.editor || !row) {
    return;
  }
  const { opensOnNavigate = true } = columnDef;
  if (
    typeof opensOnNavigate === "function"
      ? opensOnNavigate(row.original)
      : opensOnNavigate
  ) {
    table.startCellEditing(active.rowId, active.columnId, "navigate");
  }
};

/**
 * Ends session `session` (ignored when it is no longer the open one), optionally writing a value, then moves like Enter
 * or Tab would and keeps an auto-edit streak going.
 *
 * @param {GridTable} table The table.
 * @param {number} session The session the editor was opened with.
 * @param {{ value: unknown } | null} write The value to write, or null when the editor saved by itself.
 * @param {GridMove} move Where to go afterwards.
 * @return {void}
 */
const endCellEdit = (
  table: GridTable,
  session: number,
  write: { value: unknown } | null,
  move?: GridMove,
): void => {
  const editing = table.atoms.gridEditing.get();
  if (editing?.session !== session) {
    return;
  }
  batch(() => {
    table.options.onGridEditingChange?.(null);
    if (write) {
      table.writeCells(
        [
          {
            rowId: editing.rowId,
            columnId: editing.columnId,
            value: write.value,
          },
        ],
        "edit",
      );
    }
    if (!move) {
      table.requestGridFocus();
      return;
    }
    table._gridEditStreak = true;
    const hasMoved = table.moveActiveCell(move, {
      wrap: move === "left" || move === "right",
    });
    // The next editor opens once its cell has focus (see `requestGridFocus`), not in the same render as this one closes.
    table.requestGridFocus(null, {
      openEditor: hasMoved && !!table.options.autoEditOnNavigate,
    });
  });
};

const cancelCellEdit = (table: GridTable, session: number): void => {
  if (table.atoms.gridEditing.get()?.session !== session) {
    return;
  }
  table._gridEditStreak = false;
  batch(() => {
    table.options.onGridEditingChange?.(null);
    table.requestGridFocus();
  });
};

const tabActiveCell = (table: GridTable, backwards: boolean): void => {
  const active = table.getActiveCell();
  if (active && getCanOpenCellEditor(table, active.rowId, active.columnId)) {
    // Tabbing off an editable cell that wasn't being edited ends the streak.
    table._gridEditStreak = false;
  }
  if (
    table.moveActiveCell(backwards ? "left" : "right", { wrap: true }) &&
    table._gridEditStreak &&
    table.options.autoEditOnNavigate
  ) {
    table.requestGridFocus(null, { openEditor: true });
  }
};

/**
 * Applies writes to the editable cells whose value actually changes. One pass with the column lookups cached per column,
 * so a paste or fill of many thousands of cells costs one row lookup and one comparison per cell.
 */
const writeCells = (
  table: GridTable,
  writes: ReadonlyArray<GridCellWrite>,
  source: CellChangeSource,
): Array<CellChange> => {
  const changes: Array<CellChange> = [];
  const { rowsById } = table.getCoreRowModel();
  const columnDefs = new Map<string, ReturnType<GridTable["getColumn"]>>();
  for (let index = 0; index < writes.length; index++) {
    const { rowId, columnId, value } = writes[index];
    const row = rowsById[rowId];
    if (!row) {
      continue;
    }
    let column = columnDefs.get(columnId);
    if (column === undefined && !columnDefs.has(columnId)) {
      column = table.getColumn(columnId);
      columnDefs.set(columnId, column);
    }
    const columnDef = column?.columnDef;
    if (
      !columnDef?.editor ||
      (columnDef.canEditCell && !columnDef.canEditCell(row.original))
    ) {
      continue;
    }
    const oldValue = row.getValue(columnId);
    if (isSameCellValue(oldValue, value)) {
      continue;
    }
    changes.push({
      rowId,
      rowIndex: row.index,
      columnId,
      oldValue,
      newValue: value,
      row: row.original,
    });
  }
  if (changes.length) {
    table.recordCellChanges?.(changes);
    table.options.onCellsChange?.(changes, { source });
  }
  return changes;
};

/** Null, undefined and '' are all an empty cell; a number and its string form (as an API may return it) are the same value. */
const isEmpty = (value: unknown): boolean => value == null || value === "";

export const isSameCellValue = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b) || (isEmpty(a) && isEmpty(b))) {
    return true;
  }
  return (
    (typeof a === "number" || typeof b === "number") &&
    !isEmpty(a) &&
    !isEmpty(b) &&
    Number(a) === Number(b)
  );
};

/**
 * Re-emits recorded changes against the current data: rows may have moved (drag and drop, a refetch) since they were
 * recorded, so the row index and row object are looked up again by id. A change is only replayed onto a cell that still
 * holds the value it starts from: a row that is gone, or a cell changed outside the history since (an editor that saves
 * by itself, a refetch), is left alone instead of being overwritten.
 *
 * @param {GridTable} table The table.
 * @param {Array<RecordedCellChange>} changes Recorded changes, already inverted for undo.
 * @param {CellChangeSource} source `undo` or `redo`.
 * @return {boolean} Whether any change was replayed.
 */
const replayCellChanges = (
  table: GridTable,
  changes: ReadonlyArray<RecordedCellChange>,
  source: CellChangeSource,
): boolean => {
  const current: Array<CellChange> = [];
  const { rowsById } = table.getCoreRowModel();
  for (let index = 0; index < changes.length; index++) {
    const change = changes[index];
    const row = rowsById[change.rowId];
    if (
      row &&
      isSameCellValue(row.getValue(change.columnId), change.oldValue)
    ) {
      current.push({ ...change, rowIndex: row.index, row: row.original });
    }
  }
  if (current.length) {
    table.options.onCellsChange?.(current, { source });
  }
  return current.length > 0;
};

/**
 * Tints cells just written by a paste or fill. The tint holds while the selection the write made stays, and fades out
 * on the first selection change after it, so the selection's outline is the only border.
 */
const flashCells = (table: GridTable, bounds: GridBounds): void => {
  stopFlash(table);
  if (table.options.flashWrittenCells === false) {
    return;
  }

  const id = Date.now();
  const selection = table.atoms.cellSelection.get();
  const updateFlash = (next: GridFlashState | null): void =>
    table.options.onGridFlashChange?.((current) =>
      current?.id === id ? next : current,
    );
  let fadeTimer: ReturnType<typeof setTimeout> | undefined;
  table.options.onGridFlashChange?.({ ...bounds, id, fading: false });
  const subscription = table.atoms.cellSelection.subscribe(() => {
    if (
      fadeTimer !== undefined ||
      table.atoms.cellSelection.get() === selection
    ) {
      return;
    }
    updateFlash({ ...bounds, id, fading: true });
    fadeTimer = setTimeout(() => {
      stopFlash(table);
      updateFlash(null);
    }, GRID_FLASH_FADE_MS);
  });
  table._gridFlashCleanup = () => {
    subscription.unsubscribe();
    clearTimeout(fadeTimer);
  };
};

/**
 * Cell editing: one edit session at a time, owned by the table. Columns declare an `editor`; Enter, F2, typing,
 * double-click and auto-edit-on-navigate open it, and the editor ends it with commit, finish or cancel. All writes —
 * edits here, paste, fill, clear, undo — go through `writeCells` and reach the consumer through `onCellsChange`.
 * Needs `gridNavigationFeature`.
 */
export const gridEditingFeature: TableFeature = {
  getInitialState: (initialState) => ({
    gridEditing: null,
    gridFlash: null,
    ...initialState,
  }),

  getDefaultTableOptions: (table) => ({
    autoEditOnNavigate: false,
    flashWrittenCells: true,
    onGridEditingChange: makeStateUpdater("gridEditing", table),
    onGridFlashChange: makeStateUpdater("gridFlash", table),
  }),

  initTableInstanceData: (table) => {
    resetInstanceData(asGridTable(table));
  },

  resetTableInstanceData: (table) => {
    resetInstanceData(asGridTable(table));
  },

  assignCellPrototype: (prototype, table) => {
    assignPrototypeAPIs("gridEditingFeature", prototype, table, {
      cell_getCanEdit: {
        fn: (cell: GridCell) =>
          getIsCellEditable(
            asGridTable(cell.table),
            cell.row.id,
            cell.column.id,
          ),
      },
    });
  },

  constructTableAPIs: (table) => {
    const grid = asGridTable(table);
    assignTableAPIs("gridEditingFeature", table, {
      table_getEditingCell: { fn: () => grid.atoms.gridEditing.get() },
      table_autoEditActiveCell: { fn: () => autoEditActiveCell(grid) },
      table_startCellEditing: {
        fn: (
          rowId: string,
          columnId: string,
          trigger?: GridEditTrigger,
          start?: GridEditStart,
        ) => startCellEditing(grid, rowId, columnId, trigger, start),
      },
      table_commitCellEdit: {
        fn: (session: number, value: unknown, move?: GridMove) =>
          endCellEdit(grid, session, { value }, move),
      },
      table_finishCellEdit: {
        fn: (session: number, move?: GridMove) =>
          endCellEdit(grid, session, null, move),
      },
      table_cancelCellEdit: {
        fn: (session: number) => cancelCellEdit(grid, session),
      },
      table_tabActiveCell: {
        fn: (backwards: boolean) => tabActiveCell(grid, backwards),
      },
      table_endGridEditStreak: {
        fn: () => {
          grid._gridEditStreak = false;
        },
      },
      table_writeCells: {
        fn: (writes: ReadonlyArray<GridCellWrite>, source: CellChangeSource) =>
          writeCells(grid, writes, source),
      },
      table_replayCellChanges: {
        fn: (
          changes: ReadonlyArray<RecordedCellChange>,
          source: CellChangeSource,
        ) => replayCellChanges(grid, changes, source),
      },
      table_flashCells: {
        fn: (bounds: GridBounds) => flashCells(grid, bounds),
      },
    });
  },
};
