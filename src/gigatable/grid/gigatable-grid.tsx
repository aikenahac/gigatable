import { clsx } from "clsx";
import { shallow, useSelector } from "@tanstack/react-store";
import type { RowData } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { flexRender } from "@tanstack/react-table";
import React, { useLayoutEffect, useRef, useState } from "react";
import type { GridMove } from "../features/grid-shared";
import { findGridRow } from "../features/grid-shared";
import { DEFAULT_GRID_HISTORY_LIMIT } from "../features/grid-history-feature";
import type { GigatableContextMenuPosition } from "../gigatable-context-menu";
import { GigatableContextMenu } from "../gigatable-context-menu";
import type {
  GigatableColumnMeta,
  GigatableHeader,
  GigatableRow,
  GigatableTable,
} from "../gigatable-features";
import type { GigatableTheme } from "../theme/types";
import { resolveTheme } from "../theme/utils";
import { GigatableBody } from "./gigatable-body";
import type { ColumnSlot, GigatableRowComponentProps } from "./gigatable-row";
import { SpacerCell } from "./gigatable-row";
import { useGridTableContext } from "./grid-contexts";
import {
  getCenterColumnVirtualizerOptions,
  useActiveColumnId,
  useColumnSizeVars,
  useMeasureColumnsOnResize,
  usePointerDrag,
  useReactAriaFocusRestore,
} from "./grid-hooks";
import {
  CELL_CONTROL_SELECTOR,
  FILL_HANDLE_SELECTOR,
  findCell,
  focusActiveCell,
  getPinnedEdge,
  getPinnedStyle,
  GRID_CSS,
  isEditableElement,
  sizeVar,
  startTextRangeDrag,
} from "./grid-dom";

export interface GigatableGridProps<TData extends RowData> {
  theme?: GigatableTheme;
  /** Fixed row height in px. Default: the theme's row height. */
  rowHeight?: number;
  /** Height the grid scrolls within (any CSS length). Default: the `--gt-table-height` CSS variable, else 90vh. */
  maxHeight?: string;
  /** Wraps every body row, e.g. to make it a dnd-kit sortable. */
  rowComponent?: React.ComponentType<GigatableRowComponentProps<TData>>;
  getRowClassName?: (row: GigatableRow<TData>) => string | undefined;
  /** Receives the scroll container. */
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
  "aria-label"?: string;
  /** Render a sticky `<tfoot>` from the columns' `footer` definitions. */
  showFooter?: boolean;
  /**
   * Render only the unpinned columns in view. Default true. Turn it off for grids with few columns when every cell should
   * be in the DOM (find-in-page, end-to-end tests that reach a cell without scrolling). Ignored when the header has groups.
   */
  virtualizeColumns?: boolean;
  /**
   * Grow the columns to fill the scroll area while they are narrower than it and none was sized by hand. Default true.
   */
  stretchColumns?: boolean;
  /**
   * Called when the context menu's Paste could not read the clipboard (the browser blocked it, or the page is not
   * served over HTTPS). Ctrl/Cmd+V keeps working either way.
   */
  onClipboardError?: (error: unknown) => void;
}

const ARROW_MOVES: Partial<Record<string, GridMove>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const setRef = <T,>(ref: React.Ref<T> | undefined, value: T | null): void => {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref) {
    (ref as React.RefObject<T | null>).current = value;
  }
};

const ResizeHandle = <TData extends RowData>({
  table,
  header,
}: {
  table: GigatableTable<TData>;
  header: GigatableHeader<TData>;
}) => {
  const isResizing = useSelector(
    table.atoms.columnResizing,
    (state) => state.isResizingColumn === header.column.id,
  );
  const handler = header.getResizeHandler();
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${header.column.id}`}
      data-gigatable-resizer={header.column.id}
      onMouseDown={handler}
      onTouchStart={handler}
      onDoubleClick={() => header.column.resetSize()}
      onClick={(event) => event.stopPropagation()}
      // Above its own and the neighbouring header (z-index 3), below the pinned headers (4): a column scrolled under the
      // pinned columns must not put its handle on top of them.
      className={clsx(
        "absolute top-0 right-0 z-3 h-full w-1.5 cursor-col-resize touch-none select-none hover:bg-(--gt-selection-outline)",
        {
          "bg-(--gt-selection-outline)": isResizing,
        },
      )}
    />
  );
};

/**
 * The Gigatable's table component (`<table.Grid />` inside `<table.AppTable>`): an Excel-like grid that renders the
 * table and turns keyboard, pointer and clipboard events into calls to the grid features' table APIs. Virtualized rows
 * (and optionally columns), sticky header/footer, pinned and resizable columns.
 *
 * Keyboard, clipboard and pointer handling live on the grid's own elements and ignore events that come from outside its
 * DOM (dialogs and popovers rendered through portals), so the grid never interferes with the rest of the page.
 */
export const GigatableGrid = <TData extends RowData>({
  theme,
  rowHeight: rowHeightProp,
  maxHeight = "var(--gt-table-height, 90vh)",
  rowComponent,
  getRowClassName,
  ref,
  className,
  "aria-label": ariaLabel,
  showFooter = false,
  virtualizeColumns: virtualizeColumnsProp = true,
  stretchColumns = true,
  onClipboardError,
}: GigatableGridProps<TData>) => {
  const table = useGridTableContext<TData>();
  // The grid's own subscription: layout state re-renders the grid; selection and editing only re-render the rows they
  // touch. The grid renders from the table's getters, which is safe because React Compiler leaves it uncompiled (it creates
  // the column virtualizer, see grid-hooks).
  useSelector(
    table.store,
    (state) => ({
      columnOrder: state.columnOrder,
      columnPinning: state.columnPinning,
      columnVisibility: state.columnVisibility,
      sorting: state.sorting,
    }),
    { compare: shallow },
  );
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );
  const tableRef = useRef<HTMLTableElement>(null);
  const [menuPosition, setMenuPosition] =
    useState<GigatableContextMenuPosition | null>(null);
  const resolvedTheme = resolveTheme(theme);
  const rowHeight =
    rowHeightProp ?? (parseInt(resolvedTheme["--gt-row-height"], 10) || 30);
  const headerGroups = table.getHeaderGroups();
  const headerRowHeight =
    parseInt(resolvedTheme["--gt-header-height"], 10) || 40;
  const headerHeight = headerRowHeight * headerGroups.length;
  // Footer rows are header-height too, so scrolling a row into view can keep it clear of the sticky footer.
  const footerHeight = showFooter
    ? headerRowHeight * table.getFooterGroups().length
    : 0;
  const rows = table.getRowModel().rows;
  const startColumns = table.getStartVisibleLeafColumns();
  const centerColumns = table.getCenterVisibleLeafColumns();
  const endColumns = table.getEndVisibleLeafColumns();
  const columns = table.getGridColumns();
  const layoutKey = columns
    .map((column) => `${column.id}:${column.getIsPinned() || ""}`)
    .join("|");
  const isRangeSelection = table.options.gridSelectionMode !== "cell";
  // Grouped headers span columns, which spacer cells can't follow: with groups, every column renders.
  const virtualizeColumns = virtualizeColumnsProp && headerGroups.length === 1;
  const startWidth = table.getStartTotalSize();
  const endWidth = table.getEndTotalSize();
  const activeColumnId = useActiveColumnId(table);
  const columnVirtualizer = useVirtualizer(
    getCenterColumnVirtualizerOptions({
      table,
      centerColumns,
      scrollElement,
      activeColumnId,
    }),
  );
  useMeasureColumnsOnResize(columnVirtualizer, table, layoutKey);

  const slots: Array<ColumnSlot<TData>> = startColumns.map((column, index) => ({
    kind: "column",
    column,
    index,
    pinned: "start",
    pinnedEdge: getPinnedEdge(column),
  }));
  if (virtualizeColumns) {
    let cursor = startWidth;
    for (const item of columnVirtualizer.getVirtualItems()) {
      const column = centerColumns[item.index];
      if (!column) {
        continue;
      }
      if (item.start > cursor) {
        slots.push({
          kind: "spacer",
          key: `spacer-${item.index}`,
          width: item.start - cursor,
        });
      }
      slots.push({
        kind: "column",
        column,
        index: startColumns.length + item.index,
        pinned: false,
        pinnedEdge: undefined,
      });
      cursor = item.end;
    }
    const centerEnd = columnVirtualizer.getTotalSize() - endWidth;
    if (centerEnd > cursor) {
      slots.push({
        kind: "spacer",
        key: "spacer-end",
        width: centerEnd - cursor,
      });
    }
  } else {
    centerColumns.forEach((column, index) =>
      slots.push({
        kind: "column",
        column,
        index: startColumns.length + index,
        pinned: false,
        pinnedEdge: undefined,
      }),
    );
  }
  endColumns.forEach((column, index) =>
    slots.push({
      kind: "column",
      column,
      index: startColumns.length + centerColumns.length + index,
      pinned: "end",
      pinnedEdge: getPinnedEdge(column),
    }),
  );
  // Which columns are drawn, without the spacer widths: the table is `table-fixed`, so column widths come from the header
  // row alone and body rows don't re-render when a spacer changes width (every mouse move of a resize drag).
  const slotsKey = slots
    .map((slot) => (slot.kind === "spacer" ? `~${slot.key}` : slot.column.id))
    .join("|");
  const leafHeaders = headerGroups[headerGroups.length - 1]?.headers ?? [];
  const headerByColumnId = new Map(
    leafHeaders.map((header) => [header.column.id, header]),
  );

  /**
   * Columns stretch to fill the scroll area only when they all fit in it, so the column virtualizer can keep estimating from
   * the unstretched sizes: nothing is virtualized away then, and no spacer is drawn.
   */
  useColumnSizeVars(tableRef, table, layoutKey, scrollElement, stretchColumns);
  useReactAriaFocusRestore(scrollElement);
  const startDrag = usePointerDrag({ table, scrollElement, headerHeight });
  const stopTextDragRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => stopTextDragRef.current?.(), []);

  const bodyHandlers: React.HTMLAttributes<HTMLTableSectionElement> = {
    onMouseDown: (event) => {
      const target = event.target as Element;
      const td = findCell(scrollElement, target);
      if (!td || event.button !== 0 || isEditableElement(target)) {
        return;
      }
      if (target.closest(FILL_HANDLE_SELECTOR)) {
        event.preventDefault();
        startDrag("fill", event.nativeEvent);
        return;
      }
      const cell = findGridRow(
        table,
        td.dataset.rowId!,
      )?.getAllCellsByColumnId()[td.dataset.columnId!];
      if (!cell) {
        return;
      }
      table.endGridEditStreak();
      if (
        event.altKey &&
        cell.getCanEdit() &&
        cell.column.columnDef.editor?.kind === "inline"
      ) {
        // Alt/Option+click edits the cell; dragging first selects the part of its text the editor opens with.
        event.preventDefault();
        const { rowId, columnId } = td.dataset;
        table.selectGridCell(rowId!, columnId!);
        stopTextDragRef.current?.();
        stopTextDragRef.current = startTextRangeDrag(
          td,
          event.nativeEvent,
          (initialSelection) => {
            stopTextDragRef.current = null;
            table.startCellEditing(rowId!, columnId!, "alt-click", {
              initialSelection,
            });
          },
        );
        return;
      }
      cell.getSelectionStartHandler(td.ownerDocument)(event.nativeEvent);
      // Pressing a control in the cell selects the cell but leaves focus and the drag to the control (e.g. dnd-kit's handle).
      const control = target.closest(CELL_CONTROL_SELECTOR);
      if (control && td.contains(control)) {
        return;
      }
      // Focus without scrolling: the cell is under the pointer, and a scroll here would move the second click of a
      // double-click onto another cell. Starting an edit scrolls the cell fully into view.
      table.requestGridFocus();
      if (isRangeSelection && !event.shiftKey) {
        startDrag("select", event.nativeEvent);
      }
    },
    onClick: (event) => {
      const td = findCell(scrollElement, event.target);
      // Inline editors open from the Alt+mousedown gesture above; overlay editors (pickers, dialogs) open here.
      if (
        td &&
        event.altKey &&
        !table.getEditingCell() &&
        !isEditableElement(event.target as Element)
      ) {
        table.startCellEditing(
          td.dataset.rowId!,
          td.dataset.columnId!,
          "alt-click",
        );
      }
    },
    onDoubleClick: (event) => {
      const td = findCell(scrollElement, event.target);
      if (td && !isEditableElement(event.target as Element)) {
        table.startCellEditing(
          td.dataset.rowId!,
          td.dataset.columnId!,
          "double-click",
        );
      }
    },
    onContextMenu: (event) => {
      const td = findCell(scrollElement, event.target);
      if (!td || isEditableElement(event.target as Element)) {
        return;
      }
      if (
        !table.getIsCellInActiveRange(td.dataset.rowId!, td.dataset.columnId!)
      ) {
        table.endGridEditStreak();
        table.selectGridCell(td.dataset.rowId!, td.dataset.columnId!);
      }
      event.preventDefault();
      setMenuPosition({ x: event.clientX, y: event.clientY });
    },
    onFocus: (event) => {
      const target = event.target as Element;
      const td = findCell(scrollElement, target);
      if (!td || td.hasAttribute("data-active")) {
        return;
      }
      if (target !== td) {
        // A control inside a cell got focus (e.g. a popover trigger, which handles its own press): that cell is now the
        // active one, so the keyboard continues from it and focus comes back to it when the control's overlay closes.
        table.setFocusedCell(td.dataset.rowId!, td.dataset.columnId!);
        return;
      }
      if (!scrollElement?.querySelector("td[data-active]")) {
        // Tabbing into a grid with nothing selected (or a selection that is no longer shown) lands on its first cell: select it.
        table.setFocusedCell(td.dataset.rowId!, td.dataset.columnId!);
      } else if (scrollElement) {
        // Only the active cell is a tab stop; anything that focuses another cell (a stale restore) is redirected.
        focusActiveCell(scrollElement);
      }
    },
  };

  /**
   * Keyboard handling. Events whose target is outside the grid's DOM — a modal opened from a cell, an editor's popover,
   * another grid in a dialog — bubble here through React portals and are ignored: they belong to that UI. So are keys
   * typed into inputs, and keys on a control inside a cell while it is being edited.
   *
   * @param {React.KeyboardEvent<HTMLDivElement>} event The keydown.
   * @return {void}
   */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target as Element;
    if (
      !scrollElement?.contains(target) ||
      isEditableElement(target) ||
      event.nativeEvent.isComposing
    ) {
      return;
    }
    const td = findCell(scrollElement, target);
    const isOnCell = !!td && td === target;
    const editing = table.getEditingCell();
    if (editing) {
      if (!isOnCell) {
        return;
      }
      // Focus is still on a cell, so no editor took it (a cell that renders none): end the edit rather than lock the keyboard.
      table.cancelCellEdit(editing.session);
    }
    const active = table.getActiveCell();
    const mod = event.metaKey || event.ctrlKey;
    const { key } = event;
    const lowerKey = key.toLowerCase();
    const handled = (): void => {
      event.preventDefault();
      event.stopPropagation();
    };

    if (key === "ArrowDown" && event.altKey && !mod && active && isOnCell) {
      // Alt+ArrowDown opens the cell's list or picker, as in a spreadsheet's dropdown cell; ArrowDown alone moves.
      if (
        table.getColumn(active.columnId)?.columnDef.editor?.kind ===
          "overlay" &&
        table.startCellEditing(active.rowId, active.columnId, "enter")
      ) {
        handled();
        return;
      }
    }
    const arrowMove = ARROW_MOVES[key];
    if (arrowMove) {
      handled();
      table.endGridEditStreak();
      table.moveActiveCell(arrowMove, { extend: event.shiftKey, jump: mod });
      return;
    }
    if (key === "Tab") {
      // Tab moves between cells, even when the grid sits in a focus-trapping dialog.
      handled();
      table.tabActiveCell(event.shiftKey);
      return;
    }
    if (!active) {
      return;
    }
    if (key === "Home" || key === "End") {
      handled();
      table.moveActiveCellToEdge(key === "Home" ? "start" : "end", mod);
      return;
    }
    if (key === "PageUp" || key === "PageDown") {
      handled();
      const page = Math.max(
        1,
        Math.floor((scrollElement.clientHeight - headerHeight) / rowHeight) - 1,
      );
      table.moveActiveCellByRows(key === "PageUp" ? -page : page);
      return;
    }
    if (!td || !td.contains(target)) {
      return;
    }
    if (mod && lowerKey === "a") {
      handled();
      table.selectAllCells();
      return;
    }
    if (
      mod &&
      (lowerKey === "z" || lowerKey === "y") &&
      (table.options.gridHistoryLimit ?? DEFAULT_GRID_HISTORY_LIMIT) > 0
    ) {
      handled();
      if (lowerKey === "y" || event.shiftKey) {
        table.redoCellChanges();
      } else {
        table.undoCellChanges();
      }
      return;
    }
    if (!isOnCell) {
      // A button or link inside the cell has focus: Enter, Space and typing belong to it.
      return;
    }
    if (key === "Escape") {
      table.endGridEditStreak();
      if (table.collapseCellSelection()) {
        handled();
      }
      return;
    }
    if (key === "Enter" || key === "F2") {
      handled();
      table.startCellEditing(
        active.rowId,
        active.columnId,
        key === "F2" ? "f2" : "enter",
      );
      return;
    }
    if (
      (key === "Delete" || key === "Backspace") &&
      table.options.enableCellClear
    ) {
      handled();
      table.clearCellSelection();
      return;
    }
    if (key.length === 1 && !mod && !event.altKey) {
      const editor = table.getColumn(active.columnId)?.columnDef.editor;
      if (
        editor &&
        (editor.startsOnType ?? editor.kind === "inline") &&
        table.startCellEditing(active.rowId, active.columnId, "type", {
          initialInput: key,
        })
      ) {
        handled();
      }
    }
  };

  const isClipboardTarget = (target: EventTarget | null): boolean =>
    target instanceof Element &&
    !!scrollElement?.contains(target) &&
    !isEditableElement(target) &&
    !table.getEditingCell();

  const handleCopy = (
    event: React.ClipboardEvent<HTMLDivElement>,
    cut: boolean,
  ): void => {
    if (!isClipboardTarget(event.target)) {
      return;
    }
    const text = table.copyCellSelection();
    if (text === null) {
      return;
    }
    event.preventDefault();
    event.clipboardData.setData("text/plain", text);
    if (cut && table.options.enableCellClear) {
      table.clearCellSelection();
    }
  };

  const copyToClipboard = (): void => {
    const text = table.copyCellSelection();
    if (text !== null) {
      void navigator.clipboard?.writeText(text).catch(() => undefined);
    }
  };

  const pasteFromClipboard = async (): Promise<void> => {
    try {
      table.pasteCellText(await navigator.clipboard.readText());
    } catch (error) {
      onClipboardError?.(error);
    }
  };

  const renderHeader = (
    header: GigatableHeader<TData>,
    index: number,
  ): React.ReactNode => {
    const { column } = header;
    const meta = column.columnDef.meta as GigatableColumnMeta | undefined;
    return (
      <th
        key={header.id}
        role="columnheader"
        aria-colindex={index + 1}
        colSpan={header.colSpan > 1 ? header.colSpan : undefined}
        {...meta?.headerProps}
        data-pinned-edge={getPinnedEdge(column)}
        className={clsx(
          "gt-th h-(--gt-header-height) border-r border-b border-(--gt-header-border-color) bg-(--gt-header-bg) px-(--gt-cell-padding-x) text-left align-middle",
          meta?.headerClassName,
        )}
        style={{
          ...meta?.headerProps?.style,
          ...getPinnedStyle(column.id, column.getIsPinned(), 4),
          width: sizeVar(column.id),
          color: "var(--gt-header-text-color)",
          fontSize: "var(--gt-header-font-size)",
          fontFamily: "var(--gt-header-font-family)",
          fontWeight: "var(--gt-header-font-weight)",
        }}
      >
        {header.isPlaceholder
          ? null
          : flexRender(column.columnDef.header, header.getContext())}
        {table.options.enableColumnResizing && column.getCanResize() ? (
          <ResizeHandle table={table} header={header} />
        ) : null}
      </th>
    );
  };

  return (
    <>
      <style href="gigatable" precedence="default">
        {GRID_CSS}
      </style>
      {/* `isolate` keeps the sticky header and footer z-indexes inside the grid, so they don't paint over the page's own sticky headers. */}
      <div
        className={clsx(
          "gt-grid isolate box-border overflow-hidden rounded-lg border border-(--gt-cell-border-color)",
          { "select-none": isRangeSelection },
          className,
        )}
        style={{ ...resolvedTheme, backgroundColor: "var(--gt-row-bg)" }}
        onKeyDown={handleKeyDown}
        onCopy={(event) => handleCopy(event, false)}
        onCut={(event) => handleCopy(event, true)}
        onPaste={(event) => {
          if (
            !table.options.enableCellPaste ||
            !isClipboardTarget(event.target)
          ) {
            return;
          }
          event.preventDefault();
          table.pasteCellText(event.clipboardData.getData("text/plain"));
        }}
        onBlur={(event) => {
          // Runs after the blur of an editor that saves on blur, in the same event: its focus request leaves focus where
          // the user put it.
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            table.releaseGridFocus();
          }
        }}
      >
        <div
          ref={(node) => {
            setScrollElement(node);
            setRef(ref, node);
          }}
          className="gt-scroll overflow-auto outline-none"
          style={{ maxHeight }}
        >
          <table
            ref={tableRef}
            role="grid"
            aria-label={ariaLabel}
            aria-rowcount={rows.length + headerGroups.length}
            aria-colcount={columns.length}
            aria-multiselectable={isRangeSelection}
            className="table-fixed caption-bottom leading-5"
            style={{
              fontFamily: "var(--gt-cell-font-family)",
              fontSize: "var(--gt-cell-font-size)",
            }}
          >
            <thead className="sticky top-0 z-10">
              {headerGroups.map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  role="row"
                  aria-rowindex={headerGroup.depth + 1}
                >
                  {virtualizeColumns
                    ? slots.map((slot) => {
                        if (slot.kind === "spacer") {
                          return (
                            <SpacerCell
                              key={slot.key}
                              width={slot.width}
                              header
                            />
                          );
                        }
                        const header = headerByColumnId.get(slot.column.id);
                        return header ? renderHeader(header, slot.index) : null;
                      })
                    : headerGroup.headers.map((header, index) =>
                        renderHeader(header, index),
                      )}
                </tr>
              ))}
            </thead>
            <GigatableBody<TData>
              table={table}
              rows={rows}
              columns={columns}
              slots={slots}
              slotsKey={slotsKey}
              scrollElement={scrollElement}
              rowHeight={rowHeight}
              headerHeight={headerHeight}
              footerHeight={footerHeight}
              columnVirtualizer={columnVirtualizer}
              centerColumns={centerColumns}
              rowComponent={rowComponent}
              getRowClassName={getRowClassName}
              handlers={bodyHandlers}
            />
            {showFooter ? (
              <tfoot className="sticky bottom-0 z-10">
                {table.getFooterGroups().map((footerGroup) => {
                  const footerByColumnId = new Map(
                    footerGroup.headers.map((header) => [
                      header.column.id,
                      header,
                    ]),
                  );
                  return (
                    <tr key={footerGroup.id}>
                      {slots.map((slot) => {
                        if (slot.kind === "spacer") {
                          return (
                            <SpacerCell
                              key={slot.key}
                              width={slot.width}
                              header
                            />
                          );
                        }
                        const header = footerByColumnId.get(slot.column.id);
                        return header ? (
                          <th
                            key={header.id}
                            className="h-(--gt-header-height) overflow-hidden border-t border-r border-(--gt-header-border-color) bg-(--gt-header-bg) px-(--gt-cell-padding-x) text-left font-normal text-ellipsis whitespace-nowrap"
                            data-pinned-edge={getPinnedEdge(header.column)}
                            // The footer shares the header's background, so it takes the header's text colour too.
                            style={{
                              ...getPinnedStyle(
                                header.column.id,
                                header.column.getIsPinned(),
                                4,
                              ),
                              width: sizeVar(header.column.id),
                              color: "var(--gt-header-text-color)",
                            }}
                          >
                            {header.isPlaceholder
                              ? null
                              : flexRender(
                                  header.column.columnDef.footer,
                                  header.getContext(),
                                )}
                          </th>
                        ) : null;
                      })}
                    </tr>
                  );
                })}
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>
      <GigatableContextMenu
        position={menuPosition}
        themeVars={resolvedTheme}
        onClose={() => {
          setMenuPosition(null);
          table.requestGridFocus();
        }}
        onCopy={copyToClipboard}
        onPaste={
          table.options.enableCellPaste
            ? () => void pasteFromClipboard()
            : undefined
        }
      />
    </>
  );
};
