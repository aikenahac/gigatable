import type { RowData } from "@tanstack/react-table";
import React, { useState } from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import type {
  GigatableColumn,
  GigatableRow,
  GigatableTable,
} from "../gigatable-features";
import type { ColumnSlot, GigatableRowComponentProps } from "./gigatable-row";
import { GigatableGridRow } from "./gigatable-row";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  getRowVirtualizerOptions,
  useActiveRowIndex,
  useGridFocusRequests,
} from "./grid-hooks";
import { createRowInteractionAtom } from "./row-state";

/** Rows rendered beyond the viewport on each side. */
const ROW_OVERSCAN = 5;

interface GigatableBodyProps<TData extends RowData> {
  table: GigatableTable<TData>;
  rows: Array<GigatableRow<TData>>;
  columns: Array<GigatableColumn<TData>>;
  slots: Array<ColumnSlot<TData>>;
  slotsKey: string;
  scrollElement: HTMLDivElement | null;
  rowHeight: number;
  headerHeight: number;
  footerHeight: number;
  /** Scrolls the active cell's column into view. */
  columnVirtualizer: Virtualizer<HTMLDivElement, Element>;
  centerColumns: Array<GigatableColumn<TData>>;
  rowComponent?: React.ComponentType<GigatableRowComponentProps<TData>>;
  getRowClassName?: (row: GigatableRow<TData>) => string | undefined;
  handlers: React.HTMLAttributes<HTMLTableSectionElement>;
}

/** Virtualized `<tbody>`: spacer rows stand in for the rows outside the viewport. */
export const GigatableBody = <TData extends RowData>({
  table,
  rows,
  columns,
  slots,
  slotsKey,
  scrollElement,
  rowHeight,
  headerHeight,
  footerHeight,
  columnVirtualizer,
  centerColumns,
  rowComponent,
  getRowClassName,
  handlers,
}: GigatableBodyProps<TData>) => {
  const activeRowIndex = useActiveRowIndex(table);
  // Created here, where its items render (see grid-hooks): React Compiler leaves this component uncompiled.
  const virtualizer = useVirtualizer(
    getRowVirtualizerOptions({
      rows,
      scrollElement,
      rowHeight,
      headerHeight,
      footerHeight,
      overscan: ROW_OVERSCAN,
      activeRowIndex,
    }),
  );
  useGridFocusRequests({
    table,
    scrollElement,
    rowVirtualizer: virtualizer,
    columnVirtualizer,
    centerColumns,
  });
  const [interaction] = useState(() => createRowInteractionAtom(table));

  if (!rows.length) {
    return (
      <tbody {...handlers}>
        <tr>
          <td
            colSpan={columns.length || 1}
            className="h-24 border-r border-(--gt-cell-border-color) text-center align-middle"
          >
            No data.
          </td>
        </tr>
      </tbody>
    );
  }

  const fillMode = table.options.cellFillMode ?? "none";
  const rendered: Array<React.ReactNode> = [];
  let cursor = headerHeight;
  for (const item of virtualizer.getVirtualItems()) {
    const row = rows[item.index];
    if (!row) {
      continue;
    }
    if (item.start > cursor) {
      rendered.push(
        <tr
          key={`spacer-${item.index}`}
          aria-hidden="true"
          style={{ height: `${item.start - cursor}px` }}
        />,
      );
    }
    rendered.push(
      <GigatableGridRow<TData>
        key={row.id}
        table={table}
        interaction={interaction}
        fillMode={fillMode}
        row={row}
        rowIndex={item.index}
        columns={columns}
        slots={slots}
        slotsKey={slotsKey}
        rowHeight={rowHeight}
        isLastRow={item.index === rows.length - 1}
        isFallbackTabStop={activeRowIndex < 0 && item.index === 0}
        rowComponent={rowComponent}
        rowClassName={getRowClassName?.(row)}
      />,
    );
    cursor = item.end;
  }
  const end = virtualizer.getTotalSize() + headerHeight;
  if (end > cursor) {
    rendered.push(
      <tr
        key="spacer-end"
        aria-hidden="true"
        style={{ height: `${end - cursor}px` }}
      />,
    );
  }

  return <tbody {...handlers}>{rendered}</tbody>;
};
