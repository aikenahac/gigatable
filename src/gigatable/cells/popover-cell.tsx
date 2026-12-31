import type { RowData } from "@tanstack/react-table";
import * as React from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { overlayEditor, type GridEditor, type GridEditorProps } from "../index";
import { overlayEventGuards, useCellOverlay } from "./overlay";
import {
  resolveCellLabel,
  type CellLabel,
  type OverlayCellEditorProps,
} from "./types";

/** Options for {@link popoverEditor}. */
export interface PopoverEditorOptions<TValue, TData extends RowData = RowData> {
  /** Accessible name for the popover. */
  ariaLabel: CellLabel<TData>;
  /** Application-owned editor rendered inside the popover. */
  renderEditor: (props: OverlayCellEditorProps<TValue>) => React.ReactNode;
  /** Optional contextual content rendered below the editor. */
  details?: React.ReactNode | ((value: TValue, row: TData) => React.ReactNode);
  /** Additional popover panel styles. */
  contentClassName?: string;
}

interface PopoverPanelProps<TData extends RowData, TValue>
  extends PopoverEditorOptions<TValue, TData> {
  editor: GridEditorProps<TData>;
}

function PopoverPanel<TData extends RowData, TValue>({
  editor,
  ariaLabel,
  renderEditor,
  details,
  contentClassName,
}: PopoverPanelProps<TData, TValue>) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  // The draft lives here: nothing reaches the grid until Save.
  const [draft, setDraft] = React.useState(editor.value as TValue);
  useCellOverlay(editor.cellRef, panelRef, {
    gap: 8,
    onDismiss: editor.cancel,
  });

  React.useEffect(() => {
    panelRef.current
      ?.querySelector<HTMLElement>("input, select, textarea, button")
      ?.focus({ preventScroll: true });
  }, []);

  const renderedDetails =
    typeof details === "function" ? details(draft, editor.row) : details;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={resolveCellLabel(ariaLabel, editor.row)}
      className={clsx(
        "fixed z-[100] w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] p-4 text-sm text-[var(--gt-cell-text-color)] shadow-2xl",
        contentClassName,
      )}
      {...overlayEventGuards}
      onKeyDown={(event) => {
        // A form: Tab moves between its fields, and no key reaches the grid.
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          editor.cancel();
        }
      }}
    >
      {renderEditor({ value: draft, onChange: setDraft })}
      {renderedDetails ? (
        <div className="mt-4 border-t border-[var(--gt-cell-border-color)] pt-3">
          {renderedDetails}
        </div>
      ) : null}
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          className="rounded border border-[var(--gt-cell-border-color)] px-3 py-1.5 text-xs font-semibold"
          onClick={editor.cancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="rounded bg-[var(--gt-selection-outline)] px-3 py-1.5 text-xs font-semibold text-white"
          onClick={() => editor.commit(draft)}
        >
          Save
        </button>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Contextual popover editor anchored to its cell, for values edited with a small application-owned form. It keeps a
 * draft and writes it on Save; Escape, Cancel or a press outside discard it.
 *
 * @example
 * ```tsx
 * {
 *   accessorKey: "customer",
 *   editor: popoverEditor<Ticket, string>({
 *     ariaLabel: "Customer",
 *     renderEditor: ({ value, onChange }) => <CustomerForm value={value} onChange={onChange} />,
 *   }),
 * }
 * ```
 */
export function popoverEditor<
  TData extends RowData = RowData,
  TValue = unknown,
>(options: PopoverEditorOptions<TValue, TData>): GridEditor<TData> {
  return overlayEditor<TData>((editor) => (
    <PopoverPanel<TData, TValue> editor={editor} {...options} />
  ));
}

/** Props for {@link CellTrigger}. */
export interface CellTriggerProps {
  /** Accessible name announcing what the cell opens. */
  ariaLabel?: string;
  /** `button` draws a bordered chip, `text` a plain label. */
  variant?: "text" | "button";
  className?: string;
  children: React.ReactNode;
}

/**
 * Display for a cell whose editor is a popover or dialog: a compact label that reads as something to open. It is not a
 * control — the grid opens the editor (Enter, F2, double-click, Alt+ArrowDown).
 */
export const CellTrigger = React.memo(function CellTrigger({
  ariaLabel,
  variant = "text",
  className,
  children,
}: CellTriggerProps) {
  return (
    <span
      aria-haspopup="dialog"
      aria-label={ariaLabel}
      className={clsx(
        "inline-flex max-w-full items-center gap-1.5 truncate text-left font-medium text-[var(--gt-cell-text-color)]",
        variant === "button"
          ? "rounded border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] px-2 py-1 text-[0.7rem] font-semibold shadow-sm"
          : "rounded px-1.5 py-1 text-xs",
        className,
      )}
    >
      {children}
    </span>
  );
});
