import type { RowData } from "@tanstack/react-table";
import * as React from "react";
import { createPortal } from "react-dom";
import { overlayEditor, type GridEditor, type GridEditorProps } from "../index";
import { readCellPortalStyle, type CellPortalStyle } from "./portal-theme";
import type { OverlayCellEditorProps } from "./types";

/** Options for {@link dialogEditor}. */
export interface DialogEditorOptions<TValue, TData extends RowData = RowData> {
  /** Accessible dialog heading. */
  title: string | ((value: TValue, row: TData) => string);
  /** Optional supporting dialog copy. */
  description?: string | ((value: TValue, row: TData) => string);
  /** Application-owned editor rendered inside the dialog. */
  renderEditor: (props: OverlayCellEditorProps<TValue>) => React.ReactNode;
}

interface DialogPanelProps<TData extends RowData, TValue>
  extends DialogEditorOptions<TValue, TData> {
  editor: GridEditorProps<TData>;
}

function DialogPanel<TData extends RowData, TValue>({
  editor,
  title,
  description,
  renderEditor,
}: DialogPanelProps<TData, TValue>) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  // The draft lives here: nothing reaches the grid until Save.
  const [draft, setDraft] = React.useState(editor.value as TValue);
  const [portalTheme, setPortalTheme] = React.useState<CellPortalStyle | null>(
    null,
  );
  const titleId = React.useId();
  const descriptionId = React.useId();
  const resolvedTitle =
    typeof title === "function" ? title(draft, editor.row) : title;
  const resolvedDescription =
    typeof description === "function"
      ? description(draft, editor.row)
      : description;
  const { cellRef } = editor;

  React.useLayoutEffect(() => {
    if (cellRef.current) setPortalTheme(readCellPortalStyle(cellRef.current));
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    dialog.showModal();
    dialog
      .querySelector<HTMLElement>("input, select, textarea, button")
      ?.focus();
    return () => dialog.close();
  }, [cellRef]);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={resolvedDescription ? descriptionId : undefined}
      className="m-auto w-[min(42rem,calc(100%_-_2rem))] rounded-2xl border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] p-0 text-[var(--gt-cell-text-color)] shadow-2xl backdrop:bg-slate-950/50"
      style={portalTheme ?? undefined}
      onCancel={(event) => {
        event.preventDefault();
        editor.cancel();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) editor.cancel();
      }}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        // A modal form: Tab moves between its fields, and no key reaches the grid.
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          editor.cancel();
        }
      }}
    >
      <div className="p-6">
        <header>
          <h2 id={titleId} className="m-0 text-xl font-semibold tracking-tight">
            {resolvedTitle}
          </h2>
          {resolvedDescription ? (
            <p id={descriptionId} className="mt-2 text-sm leading-6 opacity-70">
              {resolvedDescription}
            </p>
          ) : null}
        </header>
        <div className="mt-5">
          {renderEditor({ value: draft, onChange: setDraft })}
        </div>
        <div className="mt-6 flex justify-end gap-2">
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
      </div>
    </dialog>,
    document.body,
  );
}

/**
 * Modal editor for long-form, application-owned content, on the native `<dialog>` element. It keeps a draft and writes
 * it on Save; Escape, Cancel or a press on the backdrop discard it.
 *
 * @example
 * ```tsx
 * {
 *   accessorKey: "summary",
 *   editor: dialogEditor<Ticket, string>({
 *     title: "Edit summary",
 *     renderEditor: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
 *   }),
 * }
 * ```
 */
export function dialogEditor<TData extends RowData = RowData, TValue = unknown>(
  options: DialogEditorOptions<TValue, TData>,
): GridEditor<TData> {
  return overlayEditor<TData>((editor) => (
    <DialogPanel<TData, TValue> editor={editor} {...options} />
  ));
}
