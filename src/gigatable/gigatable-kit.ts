import type { RowData, TableOptions, TableState } from "@tanstack/react-table";
import { createTableHook } from "@tanstack/react-table";
import type { CellChange } from "./features/grid-shared";
import type { GigatableFeatures } from "./gigatable-features";
import { gigatableFeatures } from "./gigatable-features";
import { GigatableGrid } from "./grid/gigatable-grid";
import { GigatableTableContext } from "./grid/grid-contexts";

/**
 * The Gigatable kit: TanStack's `createTableHook` with the grid features and the `Grid` table component. Every table
 * made with it carries the grid APIs (`table.moveActiveCell`, `table.undoCellChanges`, …) and renders as
 * `<table.AppTable><table.Grid /></table.AppTable>`.
 */
const {
  useAppTable,
  createAppColumnHelper: createGigatableColumnHelper,
  useTableContext: useGigatableContext,
} = createTableHook({
  features: gigatableFeatures,
  tableComponents: { Grid: GigatableGrid },
  tableContext: GigatableTableContext,
});

export { createGigatableColumnHelper, useGigatableContext };

const selectNothing = (): null => null;

/**
 * Creates a Gigatable. Unlike plain `useAppTable`, the component that calls it does not re-render on table state changes
 * unless it passes a `selector`: selection moves on every key press, and only the rows it touches should re-render. The
 * grid subscribes to what it draws; read other state with `table.Subscribe` or `useSelector(table.atoms.<slice>)`.
 *
 * @example
 * ```tsx
 * const table = useGigatable({ data, columns, getRowId, onCellsChange: (changes) => setData((rows) => applyCellChanges(rows, changes)) });
 * return (
 *   <table.AppTable>
 *     <table.Grid aria-label='Prices' />
 *   </table.AppTable>
 * );
 * ```
 *
 * @param {Omit<TableOptions<GigatableFeatures, TData>, 'features'>} options Table options, including the grid features' options.
 * @param {(state: TableState<GigatableFeatures>) => TSelected} selector State the calling component re-renders on, exposed as `table.state`.
 * @return {ReturnType<typeof useAppTable<TData, TSelected>>} The table.
 */
export const useGigatable = <TData extends RowData, TSelected = null>(
  options: Omit<TableOptions<GigatableFeatures, TData>, "features">,
  selector: (
    state: TableState<GigatableFeatures>,
  ) => TSelected = selectNothing as () => TSelected,
) => useAppTable<TData, TSelected>(options, selector);

export type GigatableInstance<
  TData extends RowData,
  TSelected = null,
> = ReturnType<typeof useGigatable<TData, TSelected>>;

/**
 * Applies changes to an array of rows immutably, writing each value under its column id. Rows that did not change keep
 * their identity, so the grid only re-renders the rows that were edited.
 *
 * @param {ReadonlyArray<TData>} data Current rows.
 * @param {ReadonlyArray<CellChange<TData>>} changes Changes from `onCellsChange`.
 * @return {Array<TData>} The new rows.
 */
export const applyCellChanges = <TData extends RowData>(
  data: ReadonlyArray<TData>,
  changes: ReadonlyArray<CellChange<TData>>,
): Array<TData> => {
  const next = data.slice();
  // Rows already copied in this call, so several changes to one row share one copy.
  const copied = new Map<number, Record<string, unknown>>();
  for (let index = 0; index < changes.length; index++) {
    const change = changes[index];
    if (change.rowIndex < 0 || change.rowIndex >= next.length) {
      continue;
    }
    let row = copied.get(change.rowIndex);
    if (!row) {
      row = { ...(next[change.rowIndex] as Record<string, unknown>) };
      copied.set(change.rowIndex, row);
      next[change.rowIndex] = row as TData;
    }
    row[change.columnId] = change.newValue;
  }
  return next;
};
