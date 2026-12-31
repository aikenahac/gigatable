import type React from "react";
import type {
  Cell,
  CellData,
  Column,
  ColumnDef,
  Header,
  Row,
  RowData,
  Table,
} from "@tanstack/react-table";
import {
  cellSelectionFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  metaHelper,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/react-table";
import { gridClipboardFeature } from "./features/grid-clipboard-feature";
import { gridEditingFeature } from "./features/grid-editing-feature";
import { gridFillFeature } from "./features/grid-fill-feature";
import { gridHistoryFeature } from "./features/grid-history-feature";
import { gridNavigationFeature } from "./features/grid-navigation-feature";

/** Presentation-only column data, read by the grid component (behaviour lives in the features' column options). */
export interface GigatableColumnMeta {
  /** Extra attributes for the column's header cell, e.g. `data-testid` or `title`. */
  headerProps?: React.ThHTMLAttributes<HTMLTableCellElement> & {
    [key: `data-${string}`]: string | undefined;
  };
  /** Extra classes for the column's header cell. */
  headerClassName?: string;
}

/**
 * Every Gigatable's features: TanStack's stock ones, then the grid plugins in dependency order (navigation builds on
 * cell selection; editing on navigation; clipboard, fill and history on editing). Module scope on purpose: TanStack
 * builds the table instance once and the features object must not change identity.
 */
export const gigatableFeatures = tableFeatures({
  cellSelectionFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  // Client-side row models: they do nothing until `sorting` or `columnFilters` state is set. With rows sorted or
  // filtered on the server, pass `manualSorting` / `manualFiltering`.
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns,
  filterFns,
  gridNavigationFeature,
  gridEditingFeature,
  gridClipboardFeature,
  gridFillFeature,
  gridHistoryFeature,
  columnMeta: metaHelper<GigatableColumnMeta>(),
});

export type GigatableFeatures = typeof gigatableFeatures;
export type GigatableTable<TData extends RowData> = Table<
  GigatableFeatures,
  TData
>;
export type GigatableColumnDef<
  TData extends RowData,
  TValue extends CellData = unknown,
> = ColumnDef<GigatableFeatures, TData, TValue>;
export type GigatableRow<TData extends RowData> = Row<GigatableFeatures, TData>;
export type GigatableCell<TData extends RowData> = Cell<
  GigatableFeatures,
  TData,
  unknown
>;
export type GigatableColumn<TData extends RowData> = Column<
  GigatableFeatures,
  TData,
  unknown
>;
export type GigatableHeader<TData extends RowData> = Header<
  GigatableFeatures,
  TData,
  unknown
>;
