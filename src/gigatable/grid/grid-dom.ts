import type React from "react";
import type { ColumnPinningPosition, RowData } from "@tanstack/react-table";
import { GRID_FLASH_FADE_MS } from "../features/grid-editing-feature";
import type { GigatableColumn } from "../gigatable-features";

/** Inputs, textareas, selects and contenteditables own their own keys, clipboard and undo. */
export const isEditableElement = (element: Element | null): boolean =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement ||
  (element instanceof HTMLElement && element.isContentEditable);

/** CSS custom property names can't hold every character a column id can. */
export const cssKey = (columnId: string): string =>
  columnId.replace(/[^a-zA-Z0-9_-]/g, "_");

export const sizeVar = (columnId: string): string =>
  `calc(var(--gt-col-${cssKey(columnId)}-size) * 1px)`;

/** Controls inside a cell (row drag handles, links, checkboxes, trigger buttons) keep their own pointer and focus. */
export const CELL_CONTROL_SELECTOR =
  'button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="switch"], [role="link"]';

export const FILL_HANDLE_SELECTOR = "[data-gigatable-fill-handle]";

/**
 * The grid cell an event happened in. Cells of another grid (opened in a dialog from one of this grid's cells) bubble
 * here through React portals and are not this grid's.
 *
 * @param {HTMLElement | null} container The grid's scroll container.
 * @param {EventTarget | null} target The event target.
 * @return {HTMLTableCellElement | null} The cell, or null.
 */
export const findCell = (
  container: HTMLElement | null,
  target: EventTarget | null,
): HTMLTableCellElement | null => {
  if (!container || !(target instanceof Element)) {
    return null;
  }
  const td = target.closest<HTMLTableCellElement>("td[data-row-id]");
  return td && container.contains(td) ? td : null;
};

/**
 * react-aria dispatches this (cancelable) on the element it is about to give focus back to when an overlay unmounts.
 * Its overlays stay mounted — and keep the rest of the page `inert` — while their exit animation runs, so by then the
 * grid may have moved on: the restore target is a stale cell, and an editor that opened meanwhile could not take focus.
 * The grid cancels the restore and focuses what is current instead.
 */
export const REACT_ARIA_RESTORE_FOCUS_EVENT = "react-aria-focus-scope-restore";

/**
 * Focuses the active cell, or the focusable element of its editor while one is open.
 *
 * @param {HTMLElement} container The grid's scroll container.
 * @return {boolean} Whether there was an active cell to focus.
 */
export const focusActiveCell = (container: HTMLElement): boolean => {
  const td = container.querySelector<HTMLTableCellElement>("td[data-active]");
  if (!td) {
    return false;
  }
  const editorTarget = td.hasAttribute("data-editing")
    ? td.querySelector<HTMLElement>(
        'input, textarea, select, [contenteditable="true"], [tabindex="0"]',
      )
    : null;
  (editorTarget ?? td).focus({ preventScroll: true });
  return true;
};

const EDGE_SCROLL_ZONE = 32;
const MAX_EDGE_SCROLL_SPEED = 22;
/** How far the fill handle sticks out of its cell; scrolling a cell into view leaves room for it. */
export const FILL_HANDLE_OVERHANG_PX = 6;

/**
 * Pixels per frame to scroll when the pointer is near (or past) an edge during a drag. From TanStack Table's
 * spreadsheet example.
 *
 * @param {number} value Pointer coordinate.
 * @param {number} start Start edge.
 * @param {number} end End edge.
 * @return {number} Signed scroll delta.
 */
export const edgeDelta = (
  value: number,
  start: number,
  end: number,
): number => {
  if (value < start + EDGE_SCROLL_ZONE) {
    return -Math.ceil(
      MAX_EDGE_SCROLL_SPEED *
        Math.min(
          1,
          Math.max(0, (start + EDGE_SCROLL_ZONE - value) / EDGE_SCROLL_ZONE),
        ),
    );
  }
  if (value > end - EDGE_SCROLL_ZONE) {
    return Math.ceil(
      MAX_EDGE_SCROLL_SPEED *
        Math.min(
          1,
          Math.max(0, (value - (end - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE),
        ),
    );
  }
  return 0;
};

export const getPinnedStyle = (
  columnId: GigatableColumn<RowData>["id"],
  pinned: ColumnPinningPosition,
  zIndex: number,
): React.CSSProperties | undefined => {
  if (!pinned) {
    return undefined;
  }
  const key = cssKey(columnId);
  return {
    position: "sticky",
    insetInlineStart:
      pinned === "start" ? `calc(var(--gt-col-${key}-start) * 1px)` : undefined,
    insetInlineEnd:
      pinned === "end" ? `calc(var(--gt-col-${key}-after) * 1px)` : undefined,
    zIndex,
  };
};

/**
 * Which side of the pinned columns a column bounds, if any: the last column pinned at the start or the first pinned at
 * the end. Its cells carry it as `data-pinned-edge`, which draws the shadow over the columns scrolled underneath.
 *
 * @param {GigatableColumn<TData>} column The column.
 * @return {'start' | 'end' | undefined} The pinned edge the column is on.
 */
export const getPinnedEdge = <TData extends RowData>(
  column: GigatableColumn<TData>,
): "start" | "end" | undefined => {
  const pinned = column.getIsPinned();
  if (pinned === "start" && column.getIsLastColumn("start")) {
    return "start";
  }
  if (pinned === "end" && column.getIsFirstColumn("end")) {
    return "end";
  }
  return undefined;
};

/**
 * Rows own the background (so a row can be tinted with an ordinary `bg-*` class) and cells inherit it, which keeps
 * sticky pinned cells opaque. Hover is a translucent layer painted over the inherited colour. Cell positioning lives
 * here rather than in a `relative` class, so it can never outrank the inline `position: sticky` of pinned cells. Cells are border-box, so a column renders exactly at its size: the pinned
 * offsets, the CSS size variables and the column virtualizer all count in column sizes.
 */
export const GRID_CSS = `
.gt-grid table { border-collapse: separate; border-spacing: 0; }
.gt-grid table > :is(thead, tbody, tfoot) > tr > :is(th, td) { box-sizing: border-box; }
.gt-grid th.gt-th, .gt-grid td.gt-cell { position: relative; }
/* The frame draws the outer edge, so the rightmost cell of each row doesn't add a second line next to it. */
.gt-grid table > :is(thead, tbody, tfoot) > tr > :is(th, td):last-child { border-right-width: 0; }
.gt-grid tr.gt-row { background-color: var(--gt-row-bg); }
.gt-grid :where(tr.gt-row:hover) { --gt-hover-layer: var(--gt-row-hover-bg); }
.gt-grid td.gt-cell { background-color: inherit; background-image: linear-gradient(var(--gt-hover-layer, transparent), var(--gt-hover-layer, transparent)); }
.gt-grid td.gt-cell.is-in-range { background-color: var(--gt-range-bg); }
.gt-grid td.gt-cell.is-fill-range { background-color: var(--gt-fill-preview-bg); }
.gt-grid td.gt-cell.gt-flash { background-color: var(--gt-paste-highlight-bg); }
.gt-grid td.gt-cell.gt-flash-out { transition: background-color ${GRID_FLASH_FADE_MS}ms ease-out; }
/* Selection, fill and flash tints show on a hovered row too: the hover layer is painted over the background colour. */
.gt-grid td.gt-cell:is(.is-in-range, .is-fill-range, .gt-flash) { background-image: none; }
.gt-grid td.gt-cell[data-active] { outline: 1.5px solid var(--gt-selection-outline); outline-offset: -2px; }
.gt-grid td.gt-cell:focus { outline: 1.5px solid var(--gt-selection-outline); outline-offset: -2px; }
/*
 * Pinned columns lift off the columns scrolled under them: a soft shadow along their inner edge, one strip per cell
 * from its top to below its border so the rows join into one line. Where scroll-driven animations exist, the table's
 * horizontal scroll fades each side's shadow in only while there is content underneath it.
 */
.gt-grid :is(th, td)[data-pinned-edge]::after { content: ''; position: absolute; top: 0; bottom: -1px; width: 10px; pointer-events: none; }
.gt-grid :is(th, td)[data-pinned-edge='start']::after { left: 100%; background: linear-gradient(to right, rgb(15 23 42 / 0.09), rgb(15 23 42 / 0.03) 45%, transparent); }
.gt-grid :is(th, td)[data-pinned-edge='end']::after { right: 100%; background: linear-gradient(to left, rgb(15 23 42 / 0.09), rgb(15 23 42 / 0.03) 45%, transparent); }
@supports (animation-timeline: scroll()) {
  .gt-grid .gt-scroll { scroll-timeline: --gt-scroll-x inline; }
  .gt-grid :is(th, td)[data-pinned-edge]::after { opacity: 0; animation: linear both; animation-timeline: --gt-scroll-x; }
  .gt-grid :is(th, td)[data-pinned-edge='start']::after { animation-name: gt-shadow-in; animation-range: 0 24px; }
  .gt-grid :is(th, td)[data-pinned-edge='end']::after { animation-name: gt-shadow-out; animation-range: calc(100% - 24px) 100%; }
}
@keyframes gt-shadow-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes gt-shadow-out { from { opacity: 1; } to { opacity: 0; } }
`;

interface CaretPosition {
  node: Node;
  offset: number;
}

const getCaretFromPoint = (
  ownerDocument: Document,
  x: number,
  y: number,
): CaretPosition | null => {
  if (typeof ownerDocument.caretPositionFromPoint === "function") {
    const position = ownerDocument.caretPositionFromPoint(x, y);
    return position
      ? { node: position.offsetNode, offset: position.offset }
      : null;
  }
  if (typeof ownerDocument.caretRangeFromPoint === "function") {
    const range = ownerDocument.caretRangeFromPoint(x, y);
    return range
      ? { node: range.startContainer, offset: range.startOffset }
      : null;
  }
  return null;
};

/**
 * Alt/Option+drag over a cell's text: selects part of the displayed value with the pointer and reports the character
 * offsets when the button is released, so the cell's editor can open with that part selected. A plain Alt+click reports
 * `null` (open with everything selected). Listeners exist only while the button is down.
 *
 * @param {HTMLTableCellElement} td The cell.
 * @param {MouseEvent} startEvent The Alt+mousedown.
 * @param {(range: { start: number; end: number } | null) => void} onEnd Receives the selected offsets.
 * @return {() => void} Stops the drag without reporting, for a grid that unmounts mid-drag.
 */
export const startTextRangeDrag = (
  td: HTMLTableCellElement,
  startEvent: MouseEvent,
  onEnd: (range: { start: number; end: number } | null) => void,
): (() => void) => {
  const ownerDocument = td.ownerDocument;
  const content =
    td.querySelector<HTMLElement>("[data-gigatable-cell-content]") ?? td;
  const selection = ownerDocument.defaultView?.getSelection() ?? null;
  // The grid is `select-none` while ranges can be dragged; the text under an Alt+drag is selectable for its duration.
  content.style.userSelect = "text";

  const caret = getCaretFromPoint(
    ownerDocument,
    startEvent.clientX,
    startEvent.clientY,
  );
  if (caret && selection && content.contains(caret.node)) {
    const range = ownerDocument.createRange();
    range.setStart(caret.node, caret.offset);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  const onMove = (event: MouseEvent): void => {
    const next = getCaretFromPoint(ownerDocument, event.clientX, event.clientY);
    if (next && selection?.rangeCount && content.contains(next.node)) {
      selection.extend(next.node, next.offset);
    }
  };
  const stop = (): void => {
    ownerDocument.removeEventListener("mousemove", onMove);
    ownerDocument.removeEventListener("mouseup", onUp);
    content.style.removeProperty("user-select");
  };
  const onUp = (): void => {
    let offsets: { start: number; end: number } | null = null;
    if (selection?.rangeCount) {
      const range = selection.getRangeAt(0);
      if (content.contains(range.startContainer)) {
        const prefix = ownerDocument.createRange();
        prefix.selectNodeContents(content);
        prefix.setEnd(range.startContainer, range.startOffset);
        const start = prefix.toString().length;
        const end = start + range.toString().length;
        offsets = end > start ? { start, end } : null;
      }
      selection.removeAllRanges();
    }
    stop();
    onEnd(offsets);
  };
  ownerDocument.addEventListener("mousemove", onMove);
  ownerDocument.addEventListener("mouseup", onUp);
  return stop;
};
