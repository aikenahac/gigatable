import { clsx } from "clsx";
import type { ColumnPinningPosition, RowData } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import React, { memo, useMemo, useRef } from "react";
import type { GridEditorProps } from "../features/grid-shared";
import { EditorHost } from "../gigatable-editors";
import type { GigatableCell } from "../gigatable-features";
import type { GridCellActionsContextValue } from "./grid-contexts";
import { GridCellActionsContext } from "./grid-contexts";
import { getPinnedStyle, sizeVar } from "./grid-dom";

export interface GigatableCellProps<TData extends RowData> {
  cell: GigatableCell<TData>;
  value: unknown;
  original: TData;
  rowIndex: number;
  columnIndex: number;
  isActive: boolean;
  isTabStop: boolean;
  editingSession: number;
  inRange: boolean;
  isFillHandle: boolean;
  fillPreview: boolean;
  fillValue: unknown;
  isFlashing: boolean;
  isFlashFading: boolean;
  isLastRow: boolean;
  isLastColumn: boolean;
  pinned: ColumnPinningPosition;
  /**
   * Which side of the pinned columns a column bounds
   * if any: the last column pinned at the start or the first pinned at the end
   */
  pinnedEdge: "start" | "end" | undefined;
}

const GigatableCellView = <TData extends RowData>({
  cell,
  value,
  original,
  rowIndex,
  columnIndex,
  isActive,
  isTabStop,
  editingSession,
  inRange,
  isFillHandle,
  fillPreview,
  fillValue,
  isFlashing,
  isFlashFading,
  isLastRow,
  isLastColumn,
  pinned,
  pinnedEdge,
}: GigatableCellProps<TData>) => {
  const tdRef = useRef<HTMLTableCellElement>(null);
  const { table } = cell;
  const { column } = cell;
  const { editor, parseValue, formatFillPreview, getCellClassName } =
    column.columnDef;
  const activeEditor = editingSession ? editor : undefined;
  // Stable per cell, so a cell that re-renders for selection does not re-render the consumers of its actions.
  const rowId = cell.row.id;
  const columnId = column.id;
  const { startCellEditing, writeCells } = table;
  const cellActions = useMemo<GridCellActionsContextValue>(
    () => ({ rowId, columnId, startCellEditing, writeCells }),
    [rowId, columnId, startCellEditing, writeCells],
  );

  const editing = editingSession ? table.getEditingCell() : null;
  const editorProps: GridEditorProps<TData> | null =
    activeEditor && editing
      ? {
          value,
          row: original,
          rowId: cell.row.id,
          columnId: column.id,
          initialInput: editing.initialInput,
          initialSelection: editing.initialSelection,
          trigger: editing.trigger,
          cellRef: tdRef,
          parseValue: (text) => {
            if (parseValue) {
              return parseValue(text, original);
            }
            return activeEditor.parseText ? activeEditor.parseText(text) : text;
          },
          commit: (nextValue, options) =>
            table.commitCellEdit(editingSession, nextValue, options?.move),
          close: (options) =>
            table.finishCellEdit(editingSession, options?.move),
          cancel: () => table.cancelCellEdit(editingSession),
          pasteIntoGrid: (text) => {
            table.cancelCellEdit(editingSession);
            table.pasteCellText(text);
          },
        }
      : null;

  /**
   * 'pinned' position is a dependency here and we need to pass the latest value coming from GigatableGrid
   * so that React Compiler won't reuse a stale cached style(via column.getIsPinned(), when pinned state changes.
   */
  const pinnedStyle = getPinnedStyle(column.id, pinned, 2);

  let content: React.ReactNode;
  if (fillPreview && fillValue !== undefined) {
    content = (
      <span className="truncate text-(--gt-fill-preview-text-color) italic">
        {formatFillPreview
          ? formatFillPreview(fillValue)
          : String(fillValue ?? "")}
      </span>
    );
  } else if (activeEditor?.kind === "inline" && editorProps) {
    content = <EditorHost editor={activeEditor} props={editorProps} />;
  } else {
    content = (
      <GridCellActionsContext value={cellActions}>
        {flexRender(column.columnDef.cell, cell.getContext())}
      </GridCellActionsContext>
    );
  }

  return (
    <td
      ref={tdRef}
      role="gridcell"
      aria-colindex={columnIndex + 1}
      aria-selected={isActive || inRange}
      tabIndex={isTabStop ? 0 : -1}
      data-row-id={cell.row.id}
      data-column-id={column.id}
      data-row-index={rowIndex}
      data-column-index={columnIndex}
      data-active={isActive ? "" : undefined}
      data-editing={editingSession ? "" : undefined}
      data-pinned-edge={pinnedEdge}
      className={clsx(
        "gt-cell h-(--gt-row-height) border-r border-b border-(--gt-cell-border-color) p-0 align-middle text-(--gt-cell-text-color)",
        {
          "cursor-text": !!editor,
          "is-in-range": inRange,
          "is-fill-range": fillPreview,
          "gt-flash": isFlashing && !isFlashFading,
          "gt-flash-out": isFlashFading,
        },
        getCellClassName?.({
          value,
          row: original,
          rowId: cell.row.id,
          columnId: column.id,
        }),
      )}
      style={{
        ...pinnedStyle,
        width: sizeVar(column.id),
        maxWidth: sizeVar(column.id),
      }}
    >
      {/* One pixel shorter than the row: the cell's bottom border is part of the row height the virtualizer counts with. */}
      <div
        data-gigatable-cell-content
        className="flex h-[calc(var(--gt-row-height)-1px)] items-center overflow-hidden px-(--gt-cell-padding-x) text-ellipsis whitespace-nowrap"
      >
        {content}
      </div>
      {activeEditor?.kind === "overlay" && editorProps ? (
        <EditorHost editor={activeEditor} props={editorProps} />
      ) : null}
      {/*
        Every cell keeps its fill handle and only shows it where the range ends. Inserting and removing it as a drag moves
        the range end would be a DOM insertion per move, which makes the browser re-check the page's :has() styles each time.
        Unpinned cells don't start a stacking context, so its z-index competes with the pinned cells (2) and the sticky
        header (10): 1 lifts it over the neighbouring cells and keeps it under both.
      */}
      <span
        aria-hidden="true"
        hidden={!isFillHandle}
        data-gigatable-fill-handle
        className={clsx(
          "absolute z-1 h-3 w-3 cursor-crosshair rounded-xs border border-(--gt-row-bg) bg-(--gt-selection-outline) shadow-[0_0_0_1px_var(--gt-cell-border-color),0_2px_5px_rgba(15,23,42,0.2)]",
          isLastRow ? "bottom-0" : "bottom-[-5px]",
          isLastColumn ? "right-0" : "right-[-5px]",
        )}
      />
    </td>
  );
};

/**
 * Cells re-render when their value, row, state or layout changes — not because a new row model was built: an edit
 * rebuilds every row object, but only the edited cell's value differs.
 */
export const GigatableGridCell = memo(
  GigatableCellView,
  (previous, next) =>
    previous.cell.id === next.cell.id &&
    Object.is(previous.value, next.value) &&
    previous.original === next.original &&
    previous.cell.column.columnDef === next.cell.column.columnDef &&
    previous.rowIndex === next.rowIndex &&
    previous.columnIndex === next.columnIndex &&
    previous.isActive === next.isActive &&
    previous.isTabStop === next.isTabStop &&
    previous.editingSession === next.editingSession &&
    previous.inRange === next.inRange &&
    previous.isFillHandle === next.isFillHandle &&
    previous.fillPreview === next.fillPreview &&
    Object.is(previous.fillValue, next.fillValue) &&
    previous.isFlashing === next.isFlashing &&
    previous.isFlashFading === next.isFlashFading &&
    previous.isLastRow === next.isLastRow &&
    previous.isLastColumn === next.isLastColumn &&
    previous.pinned === next.pinned &&
    previous.pinnedEdge === next.pinnedEdge,
) as typeof GigatableCellView;
