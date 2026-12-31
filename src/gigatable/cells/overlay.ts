import * as React from "react";
import { readCellPortalStyle } from "./portal-theme";

const VIEWPORT_MARGIN = 12;

interface CellOverlayOptions {
  /** Space between the cell and the panel. */
  gap?: number;
  /** Called on a pointer press outside the panel. */
  onDismiss: () => void;
}

/**
 * Positions a body-level editor panel against the cell it edits and keeps it there: below the cell when it fits, above
 * otherwise, inside the viewport either way. It follows the cell while the grid scrolls (opening an editor scrolls its
 * cell into view) and copies the grid's theme variables, which a portal does not inherit.
 *
 * Styles are written straight to the panel in a layout effect, so it is placed before the first paint and focusable in
 * the same commit. The panel needs `position: fixed` and must not take a `style` prop of its own.
 *
 * @param cellRef The edited cell, from the editor props.
 * @param panelRef The portalled panel.
 * @param options Gap and dismissal.
 */
export function useCellOverlay(
  cellRef: React.RefObject<HTMLTableCellElement | null>,
  panelRef: React.RefObject<HTMLElement | null>,
  { gap = 6, onDismiss }: CellOverlayOptions,
): void {
  const dismiss = React.useEffectEvent(onDismiss);

  React.useLayoutEffect(() => {
    const cell = cellRef.current;
    const panel = panelRef.current;
    if (!cell || !panel) {
      return undefined;
    }
    const theme = readCellPortalStyle(cell);
    for (const [variable, value] of Object.entries(theme)) {
      panel.style.setProperty(variable, value);
    }
    const update = (): void => {
      const rect = cell.getBoundingClientRect();
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const left = Math.min(
        Math.max(VIEWPORT_MARGIN, rect.left),
        Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
      );
      const top =
        rect.bottom + gap + height + VIEWPORT_MARGIN <= window.innerHeight
          ? rect.bottom + gap
          : Math.max(VIEWPORT_MARGIN, rect.top - height - gap);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    update();
    const onPointerDown = (event: PointerEvent): void => {
      if (!(event.target instanceof Node) || !panel.contains(event.target)) {
        dismiss();
      }
    };
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [cellRef, panelRef, gap]);
}

/** Keeps an overlay's pointer and key events from reaching the grid through React's tree. */
export const overlayEventGuards = {
  onMouseDown: (event: React.MouseEvent) => event.stopPropagation(),
  onClick: (event: React.MouseEvent) => event.stopPropagation(),
  onDoubleClick: (event: React.MouseEvent) => event.stopPropagation(),
  onContextMenu: (event: React.MouseEvent) => event.stopPropagation(),
};
