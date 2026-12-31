import { useSelector } from "@tanstack/react-store";
import type { RowData } from "@tanstack/react-table";
import type {
  Range,
  Virtualizer,
  VirtualizerOptions,
} from "@tanstack/react-virtual";
import {
  defaultRangeExtractor,
  observeElementRect,
} from "@tanstack/react-virtual";
import type React from "react";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { last } from "../features/grid-shared";
import type {
  GigatableColumn,
  GigatableRow,
  GigatableTable,
} from "../gigatable-features";
import {
  cssKey,
  edgeDelta,
  findCell,
  FILL_HANDLE_OVERHANG_PX,
  focusActiveCell,
  REACT_ARIA_RESTORE_FOCUS_EVENT,
} from "./grid-dom";

/**
 * The grid's effects. Each one synchronizes with something outside React — DOM focus and scrolling, DOM events, a store
 * subscription — which is what effects are for; everything the grid renders comes from state during render.
 */

/** Keeps the virtualizer's range plus one index that must stay mounted (the active row or column keeps DOM focus). */
const withMountedIndex =
  (index: number) =>
  (range: Range): Array<number> => {
    const indexes = defaultRangeExtractor(range);
    if (index >= 0 && !indexes.includes(index)) {
      indexes.push(index);
      indexes.sort((a, b) => a - b);
    }
    return indexes;
  };

/**
 * `useFlushSync: false`: the React adapter otherwise re-renders synchronously (`flushSync`) inside every scroll event, so
 * mounting the row that scrolls in lands in the same frame as the scroll and holding an arrow key stutters. Without it the
 * scroll paints first and the row mounts right after; the overscan keeps that row offscreen, so nothing visible is late.
 */
type GridVirtualizerOptions = Omit<
  VirtualizerOptions<HTMLDivElement, Element>,
  "observeElementOffset" | "scrollToFn"
> & {
  useFlushSync: boolean;
};

/**
 * Measures the scroll area without its scrollbars. TanStack Virtual's default reports the border box, scrollbars
 * included, so scrolling a cell into view stopped a scrollbar's width short: the cell stayed partly under the pinned
 * columns at the end, or under the horizontal scrollbar.
 *
 * @param {Virtualizer<HTMLDivElement, Element>} instance The virtualizer.
 * @param {(rect: { width: number; height: number }) => void} cb Receives the size.
 * @return {void | (() => void)} Stops observing.
 */
const observeClientRect: VirtualizerOptions<
  HTMLDivElement,
  Element
>["observeElementRect"] = (instance, cb) =>
  observeElementRect(instance, () => {
    const element = instance.scrollElement;
    if (element) {
      cb({ width: element.clientWidth, height: element.clientHeight });
    }
  });

/**
 * Index of the active row in the rendered rows, or -1. The row virtualizer keeps that row mounted.
 *
 * @param {GigatableTable<TData>} table The table.
 * @return {number} The active row's index.
 */
export const useActiveRowIndex = <TData extends RowData>(
  table: GigatableTable<TData>,
): number => {
  const activeRowId = useSelector(
    table.atoms.cellSelection,
    (ranges) => last(ranges)?.anchorRowId ?? null,
  );
  return activeRowId === null
    ? -1
    : (table.getGridRowIndexes().get(activeRowId) ?? -1);
};

/**
 * Id of the active column, or null. The column virtualizer keeps that column mounted.
 *
 * @param {GigatableTable<TData>} table The table.
 * @return {string | null} The active column's id.
 */
export const useActiveColumnId = <TData extends RowData>(
  table: GigatableTable<TData>,
): string | null =>
  useSelector(
    table.atoms.cellSelection,
    (ranges) => last(ranges)?.anchorColumnId ?? null,
  );

/*
 * The virtualizers themselves are created with `useVirtualizer` in the components that render their items (the body
 * for rows, the grid for columns), as in TanStack's virtualized examples. React Compiler knows `useVirtualizer` returns
 * a mutable object it can't memoize and leaves those components uncompiled; called through a custom hook, the calling
 * component would be compiled and keep rendering a stale range. The rows and cells they render are memoized.
 */

interface RowVirtualizerOptionsInput<TData extends RowData> {
  rows: Array<GigatableRow<TData>>;
  scrollElement: HTMLDivElement | null;
  rowHeight: number;
  headerHeight: number;
  footerHeight: number;
  overscan: number;
  activeRowIndex: number;
}

/**
 * Options of the body's row virtualizer. The active row stays mounted however far it scrolls away, so it keeps DOM
 * focus and keyboard events keep coming. Scrolling a row into view keeps it clear of the sticky header and footer (and
 * leaves room for the fill handle), as in TanStack's spreadsheet example.
 *
 * @param {RowVirtualizerOptionsInput<TData>} input Rows, scroll container, sizes and the active row.
 * @return {GridVirtualizerOptions} Options for `useVirtualizer`.
 */
export const getRowVirtualizerOptions = <TData extends RowData>({
  rows,
  scrollElement,
  rowHeight,
  headerHeight,
  footerHeight,
  overscan,
  activeRowIndex,
}: RowVirtualizerOptionsInput<TData>): GridVirtualizerOptions => ({
  useFlushSync: false,
  count: rows.length,
  getScrollElement: () => scrollElement,
  observeElementRect: observeClientRect,
  estimateSize: () => rowHeight,
  overscan,
  scrollMargin: headerHeight,
  scrollPaddingStart: headerHeight,
  scrollPaddingEnd: footerHeight + FILL_HANDLE_OVERHANG_PX,
  // No `getItemKey`: rows are a fixed height and never measured, so the default index keys do. A key function made per
  // render would be a new measurement option every time, and the virtualizer would rebuild every row's measurement
  // (100,000 of them) on each arrow key and each edit.
  rangeExtractor: withMountedIndex(activeRowIndex),
});

const columnKeyGetters = new WeakMap<
  ReadonlyArray<unknown>,
  (index: number) => string | number
>();

/**
 * One key function per columns array. The virtualizer rebuilds all its measurements when `getItemKey` changes identity,
 * so it must not be a new function on every render.
 *
 * @param {Array<GigatableColumn<TData>>} centerColumns The unpinned columns.
 * @return {(index: number) => string | number} Returns the id of the column at an index.
 */
const getColumnKeyGetter = <TData extends RowData>(
  centerColumns: Array<GigatableColumn<TData>>,
): ((index: number) => string | number) => {
  let getter = columnKeyGetters.get(centerColumns);
  if (!getter) {
    getter = (index) => centerColumns[index]?.id ?? index;
    columnKeyGetters.set(centerColumns, getter);
  }
  return getter;
};

interface CenterColumnVirtualizerOptionsInput<TData extends RowData> {
  table: GigatableTable<TData>;
  centerColumns: Array<GigatableColumn<TData>>;
  scrollElement: HTMLDivElement | null;
  activeColumnId: string | null;
}

/**
 * Options of the grid's column virtualizer, like TanStack's virtualized-columns example: only unpinned columns are
 * virtualized (pinned ones always render), and the active column stays mounted so its cell keeps DOM focus. It always
 * counts the unpinned columns, so it can scroll one into view (clear of the pinned columns) even when the grid renders
 * them all.
 *
 * @param {CenterColumnVirtualizerOptionsInput<TData>} input Columns, scroll container and the active column.
 * @return {GridVirtualizerOptions} Options for `useVirtualizer`.
 */
export const getCenterColumnVirtualizerOptions = <TData extends RowData>({
  table,
  centerColumns,
  scrollElement,
  activeColumnId,
}: CenterColumnVirtualizerOptionsInput<TData>): GridVirtualizerOptions => ({
  useFlushSync: false,
  horizontal: true,
  count: centerColumns.length,
  getScrollElement: () => scrollElement,
  observeElementRect: observeClientRect,
  estimateSize: (index) => centerColumns[index]?.getSize() ?? 150,
  getItemKey: getColumnKeyGetter(centerColumns),
  paddingStart: table.getStartTotalSize(),
  paddingEnd: table.getEndTotalSize(),
  scrollPaddingStart: table.getStartTotalSize(),
  scrollPaddingEnd: table.getEndTotalSize() + FILL_HANDLE_OVERHANG_PX,
  overscan: 3,
  rangeExtractor: withMountedIndex(
    activeColumnId === null
      ? -1
      : centerColumns.findIndex((column) => column.id === activeColumnId),
  ),
});

/**
 * Re-measures the column virtualizer when a column is resized, straight from the sizing state, so a resize does not
 * re-render the grid to do it.
 *
 * @param {Virtualizer<HTMLDivElement, Element>} virtualizer The column virtualizer.
 * @param {GigatableTable<TData>} table The table.
 * @param {string} layoutKey Changes whenever the visible columns or their pinning do.
 * @return {void}
 */
export const useMeasureColumnsOnResize = <TData extends RowData>(
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  table: GigatableTable<TData>,
  layoutKey: string,
): void => {
  const columnSizing = table.atoms.columnSizing;

  useLayoutEffect(() => {
    virtualizer.measure();
    const subscription = columnSizing.subscribe(() => virtualizer.measure());
    return () => subscription.unsubscribe();
  }, [virtualizer, columnSizing, layoutKey]);
};

/**
 * getRenderedColumnWidths returns the width each visible column is drawn at. When the columns are narrower than the
 * scroll area, they all grow by the same factor so the grid fills it, and the rounding remainder goes to the last column so
 * the widths add up exactly to the available width (no horizontal scrollbar).
 *
 * @param {Array<GigatableColumn<TData>>} columns The visible leaf columns, in display order.
 * @param {number} availableWidth The scroll area's width without its scrollbar, or 0 when the columns must not stretch.
 * @returns {Map<string, number>} The width in px per column id.
 */
const getRenderedColumnWidths = <TData extends RowData>(
  columns: Array<GigatableColumn<TData>>,
  availableWidth: number,
): Map<string, number> => {
  const totalWidth = columns.reduce((sum, column) => sum + column.getSize(), 0);
  const widths = new Map(
    columns.map((column) => [column.id, column.getSize()]),
  );
  const lastColumn = last(columns);
  if (!lastColumn || totalWidth <= 0 || availableWidth <= totalWidth) {
    return widths;
  }

  const scale = availableWidth / totalWidth;
  let stretchedTotal = 0;
  for (const column of columns) {
    const width = Math.floor(column.getSize() * scale);
    widths.set(column.id, width);
    stretchedTotal += width;
  }
  widths.set(
    lastColumn.id,
    (widths.get(lastColumn.id) ?? 0) + availableWidth - stretchedTotal,
  );
  return widths;
};

/**
 * useColumnSizeVars writes column widths and pinned offsets as CSS variables straight onto the `<table>`, so resizing a
 * column re-renders nothing. Columns narrower than the scroll area are stretched to fill it.
 *
 * @param {React.RefObject<HTMLTableElement | null>} tableRef The `<table>`.
 * @param {GigatableTable<TData>} table The table.
 * @param {string} layoutKey Changes whenever the visible columns or their pinning do.
 * @param {HTMLDivElement | null} scrollElement The grid's scroll area, whose width the columns stretch to fill.
 * @param {boolean} stretch Whether columns narrower than the scroll area grow to fill it.
 * @returns {void}
 */
export const useColumnSizeVars = <TData extends RowData>(
  tableRef: React.RefObject<HTMLTableElement | null>,
  table: GigatableTable<TData>,
  layoutKey: string,
  scrollElement: HTMLDivElement | null,
  stretch: boolean,
): void => {
  const columnSizing = table.atoms.columnSizing;
  // Table APIs are assigned once on the table instance, so these keep their identity across renders.
  const {
    getVisibleLeafColumns,
    getStartVisibleLeafColumns,
    getEndVisibleLeafColumns,
  } = table;

  useLayoutEffect(() => {
    const element = tableRef.current;
    if (!element) {
      return undefined;
    }
    /**
     * What was last written, so a resize drag only touches the variables that changed: the dragged column's size and the
     * offsets of the pinned columns after it, instead of every column's on every mouse move.
     */
    const written = new Map<string, string>();
    const setVar = (name: string, value: number): void => {
      const text = String(value);
      if (written.get(name) !== text) {
        written.set(name, text);
        element.style.setProperty(name, text);
      }
    };
    const write = (): void => {
      const columns = getVisibleLeafColumns();

      /**
       * Stretching only applies while no column width is set in the sizing state. Once widths are set (a resize drag, or
       * widths a page restores or sets itself), they are drawn exactly as given: a stretched column would no longer follow
       * the cursor while it is dragged, because every other column's share of the extra width changes with it.
       */
      const isSizedByHand = Object.keys(columnSizing.get()).length > 0;
      const widths = getRenderedColumnWidths(
        columns,
        isSizedByHand || !stretch ? 0 : (scrollElement?.clientWidth ?? 0),
      );

      /** Pinned offsets are summed from the drawn widths, so sticky columns stay aligned with stretched ones. */
      let startOffset = 0;
      for (const column of getStartVisibleLeafColumns()) {
        setVar(`--gt-col-${cssKey(column.id)}-start`, startOffset);
        startOffset += widths.get(column.id) ?? column.getSize();
      }
      let endOffset = 0;
      const endColumns = getEndVisibleLeafColumns();
      for (let index = endColumns.length - 1; index >= 0; index--) {
        const column = endColumns[index];
        setVar(`--gt-col-${cssKey(column.id)}-after`, endOffset);
        endOffset += widths.get(column.id) ?? column.getSize();
      }

      let totalWidth = 0;
      for (const column of columns) {
        const width = widths.get(column.id) ?? column.getSize();
        setVar(`--gt-col-${cssKey(column.id)}-size`, width);
        totalWidth += width;
      }
      const tableWidth = `${totalWidth}px`;
      if (written.get("width") !== tableWidth) {
        written.set("width", tableWidth);
        element.style.width = tableWidth;
      }
    };
    write();
    const subscription = columnSizing.subscribe(write);

    /** The scroll area changes width with the window, the side menu and the vertical scrollbar appearing. */
    const resizeObserver =
      scrollElement && stretch ? new ResizeObserver(write) : null;
    if (scrollElement) {
      resizeObserver?.observe(scrollElement);
    }
    return () => {
      subscription.unsubscribe();
      resizeObserver?.disconnect();
    };
  }, [
    tableRef,
    columnSizing,
    getVisibleLeafColumns,
    getStartVisibleLeafColumns,
    getEndVisibleLeafColumns,
    layoutKey,
    scrollElement,
    stretch,
  ]);
};

interface GridFocusRequestsInput<TData extends RowData> {
  table: GigatableTable<TData>;
  scrollElement: HTMLDivElement | null;
  rowVirtualizer: Virtualizer<HTMLDivElement, Element>;
  columnVirtualizer: Virtualizer<HTMLDivElement, Element>;
  centerColumns: Array<GigatableColumn<TData>>;
}

/**
 * Acts on the table's focus requests (`gridFocus`), once each. It scrolls the requested cell into view through the row and
 * column virtualizers (pinned columns never scroll sideways), then gives the active cell DOM focus — unless an editor is
 * open (it focuses itself), focus is already on a control inside the cell, or the request was released to an element
 * outside the grid — and, for an edit streak, opens the cell's editor.
 *
 * It is a passive effect because react-aria makes the page inert for a modal overlay and lifts it in a passive effect's
 * cleanup, which React runs before the effects of the same commit: an editor that just closed has let go of the page by
 * then. Opening the next editor after that, with focus on its cell, is what lets it hand focus back to the cell when it
 * closes. Requests come from keyboard and pointer input, whose passive effects React runs before the browser paints, so
 * the scroll is never a frame late. The virtualizers keep the active row and column mounted, so the active cell is in the
 * DOM by the time this runs.
 *
 * @param {GridFocusRequestsInput<TData>} input The table, scroll container, virtualizers and unpinned columns.
 * @return {void}
 */
export const useGridFocusRequests = <TData extends RowData>({
  table,
  scrollElement,
  rowVirtualizer,
  columnVirtualizer,
  centerColumns,
}: GridFocusRequestsInput<TData>): void => {
  const focus = useSelector(table.atoms.gridFocus);

  // What a request does reads the latest table, virtualizers and DOM; only a new request (token) runs it.
  const handleFocusRequest = useEffectEvent((): void => {
    const { reveal } = focus;
    if (reveal) {
      const rowIndex = table.getGridRowIndexes().get(reveal.rowId);
      if (rowIndex !== undefined) {
        rowVirtualizer.scrollToIndex(rowIndex, { align: "auto" });
      }
      const columnIndex = centerColumns.findIndex(
        (column) => column.id === reveal.columnId,
      );
      if (columnIndex >= 0) {
        columnVirtualizer.scrollToIndex(columnIndex, { align: "auto" });
      }
    }
    if (!scrollElement || focus.released || table.getEditingCell()) {
      return;
    }
    const td = scrollElement.querySelector<HTMLElement>("td[data-active]");
    const activeElement = td?.ownerDocument.activeElement;
    if (td && (activeElement === td || !td.contains(activeElement ?? null))) {
      td.focus({ preventScroll: true });
    }
    if (focus.openEditor) {
      table.autoEditActiveCell();
    }
  });

  useEffect(() => {
    if (focus.token) {
      handleFocusRequest();
    }
  }, [focus.token]);
};

/**
 * react-aria gives focus back to an overlay's trigger when the overlay unmounts — after its exit animation, by which time
 * the grid may have moved on. The grid cancels that restore and focuses the active cell (or its open editor) instead.
 *
 * @param {HTMLDivElement | null} scrollElement The grid's scroll container.
 * @return {void}
 */
export const useReactAriaFocusRestore = (
  scrollElement: HTMLDivElement | null,
): void => {
  useLayoutEffect(() => {
    if (!scrollElement) {
      return undefined;
    }
    const onRestoreFocus = (event: Event): void => {
      if (
        event.target instanceof Element &&
        scrollElement.contains(event.target) &&
        focusActiveCell(scrollElement)
      ) {
        event.preventDefault();
      }
    };
    scrollElement.addEventListener(
      REACT_ARIA_RESTORE_FOCUS_EVENT,
      onRestoreFocus,
    );
    return () =>
      scrollElement.removeEventListener(
        REACT_ARIA_RESTORE_FOCUS_EVENT,
        onRestoreFocus,
      );
  }, [scrollElement]);
};

export type GridDragKind = "select" | "fill";

interface UsePointerDragInput<TData extends RowData> {
  table: GigatableTable<TData>;
  scrollElement: HTMLDivElement | null;
  headerHeight: number;
}

/**
 * Pointer drags — range selection and the fill handle — with edge auto-scroll, from TanStack Table's spreadsheet example.
 * Window listeners exist only while a drag runs, and a drag still running when the grid unmounts is stopped.
 *
 * @param {UsePointerDragInput<TData>} input The table, scroll container and header height.
 * @return {(kind: GridDragKind, startEvent: MouseEvent) => void} Starts a drag from a mousedown.
 */
export const usePointerDrag = <TData extends RowData>({
  table,
  scrollElement,
  headerHeight,
}: UsePointerDragInput<TData>): ((
  kind: GridDragKind,
  startEvent: MouseEvent,
) => void) => {
  const stopDragRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => stopDragRef.current?.(), []);

  return (kind, startEvent) => {
    const container = scrollElement;
    if (!container || (kind === "fill" && !table.startCellFill())) {
      return;
    }
    const pointer = { x: startEvent.clientX, y: startEvent.clientY };
    // Mouse moves arrive faster than frames; the selection follows the pointer once per frame.
    let hasMoved = false;
    let frame = 0;

    const followPointer = (): void => {
      const rect = container.getBoundingClientRect();
      const x = Math.min(
        Math.max(pointer.x, rect.left + 2),
        rect.left + container.clientWidth - 2,
      );
      const y = Math.min(
        Math.max(pointer.y, rect.top + headerHeight + 2),
        rect.top + container.clientHeight - 2,
      );
      const td = findCell(
        container,
        container.ownerDocument.elementFromPoint(x, y),
      );
      if (!td) {
        return;
      }
      if (kind === "fill") {
        table.updateCellFill(
          Number(td.dataset.rowIndex),
          Number(td.dataset.columnIndex),
        );
      } else {
        table.extendCellSelectionTo(td.dataset.rowId!, td.dataset.columnId!);
      }
    };
    const tick = (): void => {
      const rect = container.getBoundingClientRect();
      const deltaX = edgeDelta(
        pointer.x,
        rect.left + table.getStartTotalSize(),
        rect.left + container.clientWidth - table.getEndTotalSize(),
      );
      const deltaY = edgeDelta(
        pointer.y,
        rect.top + headerHeight,
        rect.top + container.clientHeight,
      );
      if (deltaX || deltaY) {
        container.scrollLeft += deltaX;
        container.scrollTop += deltaY;
      }
      if (hasMoved || deltaX || deltaY) {
        hasMoved = false;
        followPointer();
      }
      frame = requestAnimationFrame(tick);
    };
    const onMove = (event: MouseEvent): void => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      hasMoved = true;
    };
    const onUp = (): void => {
      cancelAnimationFrame(frame);
      if (hasMoved) {
        followPointer();
      }
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      stopDragRef.current = null;
      if (kind === "fill") {
        table.endCellFill();
      }
    };

    stopDragRef.current?.();
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    stopDragRef.current = onUp;
    frame = requestAnimationFrame(tick);
  };
};
