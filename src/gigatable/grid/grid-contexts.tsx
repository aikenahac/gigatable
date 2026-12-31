import type { RowData } from "@tanstack/react-table";
import { createTableHookContexts } from "@tanstack/react-table";
import { createContext, use } from "react";
import type { GigatableFeatures, GigatableTable } from "../gigatable-features";

/**
 * The table context `createTableHook` provides through `<table.AppTable>`, created with TanStack's
 * `createTableHookContexts` so the grid component (a table component of the same kit) can read it without importing the
 * kit.
 */
export const {
  tableContext: GigatableTableContext,
  useTableContext: useGridTableContext,
} = createTableHookContexts<GigatableFeatures>();

type GridTableApis = GigatableTable<RowData>;

/**
 * What a column's cell renderer can do from inside its cell: start the cell's edit and write a value. Table APIs, which
 * can be passed around detached (cell APIs live on the cell prototype and need their cell). None of it depends on the
 * row type, so every grid provides the same shape.
 */
export interface GridCellActionsContextValue {
  rowId: string;
  columnId: string;
  startCellEditing: GridTableApis["startCellEditing"];
  writeCells: GridTableApis["writeCells"];
}

export const GridCellActionsContext =
  createContext<GridCellActionsContextValue | null>(null);

/**
 * The cell being rendered, or null outside a grid.
 *
 * @return {GridCellActionsContextValue | null} The cell's actions.
 */
export const useGridCellActionsContext =
  (): GridCellActionsContextValue | null => use(GridCellActionsContext);
