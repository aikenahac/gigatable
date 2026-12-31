import { clsx } from "clsx";
import type { ReadonlyAtom } from "@tanstack/react-store";
import { shallow, useSelector } from "@tanstack/react-store";
import type { ColumnPinningPosition, RowData } from "@tanstack/react-table";
import React, { memo } from "react";
import type { GridFillMode } from "../features/grid-fill-feature";
import type {
  GigatableColumn,
  GigatableRow,
  GigatableTable,
} from "../gigatable-features";
import { GigatableGridCell } from "./gigatable-cell";
import type { RowInteractionSource } from "./row-state";
import { computeRowState } from "./row-state";

/** A rendered column position: a real column (with its display index) or a spacer standing in for virtualized ones. */
export type ColumnSlot<TData extends RowData> =
  | {
      kind: "column";
      column: GigatableColumn<TData>;
      index: number;
      pinned: ColumnPinningPosition;
      /**
       * Which side of the pinned columns a column bounds
       * if any: the last column pinned at the start or the first pinned at the end
       */
      pinnedEdge: "start" | "end" | undefined;
    }
  | { kind: "spacer"; key: string; width: number };

/**
 * Stands in for the columns scrolled out of the window. Only the header's spacer carries a width: the table is
 * `table-fixed`, so the body's spacers follow it.
 */
export const SpacerCell = ({
  width,
  header = false,
}: {
  width?: number;
  header?: boolean;
}) =>
  header ? (
    <th
      aria-hidden="true"
      className="bg-(--gt-header-bg) p-0"
      style={{ width: `${width ?? 0}px` }}
    />
  ) : (
    <td aria-hidden="true" className="p-0" />
  );

/** Props a custom row component receives. Spread `rowProps` on the `<tr>` and render `children` inside it. */
export interface GigatableRowComponentProps<TData extends RowData> {
  row: GigatableRow<TData>;
  rowProps: React.HTMLAttributes<HTMLTableRowElement> & {
    "data-row-id": string;
    "aria-rowindex": number;
  };
  children: React.ReactNode;
}

interface GigatableGridRowProps<TData extends RowData> {
  table: GigatableTable<TData>;
  /** Selection, editing, fill and flash: the only state rows subscribe to. */
  interaction: ReadonlyAtom<RowInteractionSource>;
  fillMode: GridFillMode;
  row: GigatableRow<TData>;
  rowIndex: number;
  columns: Array<GigatableColumn<TData>>;
  slots: Array<ColumnSlot<TData>>;
  /** Changes whenever the drawn columns do (scrolled column window, pinning, visibility); spacer widths are left out. */
  slotsKey: string;
  rowHeight: number;
  isLastRow: boolean;
  isFallbackTabStop: boolean;
  rowComponent?: React.ComponentType<GigatableRowComponentProps<TData>>;
  rowClassName?: string;
}

const GigatableRowView = <TData extends RowData>({
  table,
  interaction,
  fillMode,
  row,
  rowIndex,
  columns,
  slots,
  rowHeight,
  isLastRow,
  isFallbackTabStop,
  rowComponent: RowComponent,
  rowClassName,
}: GigatableGridRowProps<TData>) => {
  const state = useSelector(
    interaction,
    (source) =>
      computeRowState({
        table,
        state: source,
        fillMode,
        row,
        rowIndex,
        columns,
        isFallbackTabStop,
      }),
    {
      compare: shallow,
    },
  );
  const cellsById = row.getAllCellsByColumnId();
  const lastColumnIndex = columns.length - 1;

  const children = slots.map((slot) => {
    if (slot.kind === "spacer") {
      return <SpacerCell key={slot.key} />;
    }
    const cell = cellsById[slot.column.id];
    const columnIndex = slot.index;
    const inRange =
      state.rangeMin >= 0 &&
      columnIndex >= state.rangeMin &&
      columnIndex <= state.rangeMax;
    const isFlashing =
      state.flashMin >= 0 &&
      columnIndex >= state.flashMin &&
      columnIndex <= state.flashMax;
    const fillPreview =
      state.fillMin >= 0 &&
      columnIndex >= state.fillMin &&
      columnIndex <= state.fillMax;
    const isActive = state.activeColumnId === cell.column.id;
    return (
      <GigatableGridCell<TData>
        key={cell.id}
        cell={cell}
        value={cell.getValue()}
        original={row.original}
        rowIndex={rowIndex}
        columnIndex={columnIndex}
        isActive={isActive}
        isTabStop={state.tabStopColumnId === cell.column.id}
        editingSession={
          state.editingColumnId === cell.column.id ? state.editingSession : 0
        }
        inRange={inRange}
        isFillHandle={state.fillHandleColumn === columnIndex}
        fillPreview={fillPreview}
        fillValue={fillPreview ? state.fillValue : undefined}
        isFlashing={isFlashing}
        isFlashFading={isFlashing ? state.flashFading : false}
        isLastRow={isLastRow}
        isLastColumn={columnIndex === lastColumnIndex}
        pinned={slot.pinned}
        pinnedEdge={slot.pinnedEdge}
      />
    );
  });

  const rowProps = {
    role: "row",
    // After every header row (grouped columns have several), so the numbering matches the grid's aria-rowcount.
    "aria-rowindex": table.getHeaderGroups().length + rowIndex + 1,
    "data-row-id": row.id,
    className: clsx("gt-row", rowClassName),
    style: { height: `${rowHeight}px` },
  };

  return RowComponent ? (
    <RowComponent row={row} rowProps={rowProps}>
      {children}
    </RowComponent>
  ) : (
    <tr {...rowProps}>{children}</tr>
  );
};

/**
 * A row re-renders when its data, position, layout or interaction slice changes — not when another row's does. `table`
 * is left out of the comparison: the React table object is a fresh wrapper on every parent render, its APIs are not.
 */
export const GigatableGridRow = memo(
  GigatableRowView,
  (previous, next) =>
    previous.row.id === next.row.id &&
    previous.row.original === next.row.original &&
    previous.rowIndex === next.rowIndex &&
    previous.columns === next.columns &&
    previous.slotsKey === next.slotsKey &&
    previous.interaction === next.interaction &&
    previous.fillMode === next.fillMode &&
    previous.rowHeight === next.rowHeight &&
    previous.isLastRow === next.isLastRow &&
    previous.isFallbackTabStop === next.isFallbackTabStop &&
    previous.rowComponent === next.rowComponent &&
    previous.rowClassName === next.rowClassName,
) as typeof GigatableRowView;
