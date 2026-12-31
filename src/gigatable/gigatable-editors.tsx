import type { RowData } from "@tanstack/react-table";
import React, { useState } from "react";
import type {
  GridEditor,
  GridEditorProps,
  GridMove,
} from "./features/grid-shared";

/**
 * Key handling every editor shares: Enter/Shift+Enter commit and move down/up, Tab/Shift+Tab commit and move
 * right/left, Escape cancels. Handled keys stop propagating, so a host dialog never sees an Escape that only meant
 * "cancel this edit", and react-aria's focus trap (a `document` listener) never sees the Tab.
 *
 * A multi-line editor passes `enter: 'without-shift'`: Enter commits and moves down, Shift+Enter is left to it (a new line).
 *
 * @param {React.KeyboardEvent} event The editor's keydown.
 * @param {GridEditorProps} editor The editor props.
 * @param {() => unknown} getValue Reads the draft to commit.
 * @param {{ enter?: boolean | 'without-shift' }} options Which Enter presses commit.
 * @return {boolean} Whether the key was handled.
 */
export const handleEditorKeyDown = (
  event: React.KeyboardEvent,
  editor: Pick<GridEditorProps, "commit" | "cancel">,
  getValue: () => unknown,
  { enter = true }: { enter?: boolean | "without-shift" } = {},
): boolean => {
  const isCommitEnter =
    event.key === "Enter" &&
    !event.altKey &&
    !event.nativeEvent.isComposing &&
    (enter === true || (enter === "without-shift" && !event.shiftKey));
  let move: GridMove | null = null;
  if (event.key === "Tab") {
    move = event.shiftKey ? "left" : "right";
  } else if (isCommitEnter) {
    move = event.shiftKey ? "up" : "down";
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    editor.cancel();
    return true;
  }
  if (!move) {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  editor.commit(getValue(), { move });
  return true;
};

/**
 * Classes for a custom input that fills a cell while it is edited: the cell's font and size instead of a form field's,
 * so the value doesn't shift or get cut off when the editor opens. Add the text alignment.
 */
export const gridCellInputClassName =
  "m-0 box-border h-full w-full min-w-0 border-none bg-transparent p-0 text-inherit outline-none [font:inherit] [&::-webkit-inner-spin-button]:appearance-none";

const inputClassName = gridCellInputClassName;

interface TextInputEditorProps extends GridEditorProps {
  format: (value: unknown) => string;
  parse: (text: string) => unknown;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  pasteIntoGridOnPaste: boolean;
}

/**
 * Plain input that fills the cell. Typing-to-edit starts with the typed character and the caret at the end; Enter,
 * F2 and double-click start with the current value selected. Blur commits without moving.
 */
const TextInputEditor = ({
  value,
  initialInput,
  initialSelection,
  commit,
  cancel,
  format,
  parse,
  inputMode,
  pasteIntoGrid,
  pasteIntoGridOnPaste,
  columnId,
}: TextInputEditorProps) => {
  const [draft, setDraft] = useState(() => initialInput ?? format(value));
  const commitDraft = (move?: GridMove): void => {
    const parsed = parse(draft);
    if (parsed === undefined) {
      cancel();
      return;
    }
    commit(parsed, move ? { move } : undefined);
  };

  return (
    <input
      autoFocus
      aria-label={`Edit ${columnId}`}
      className={inputClassName}
      inputMode={inputMode}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onFocus={(event) => {
        const input = event.currentTarget;
        if (initialSelection && initialInput === null) {
          // An Alt+drag over the displayed text: the same characters start selected (clamped when the editor formats differently).
          input.setSelectionRange(
            Math.min(initialSelection.start, input.value.length),
            Math.min(initialSelection.end, input.value.length),
          );
        } else if (initialInput === null) {
          input.select();
        }
      }}
      onBlur={() => commitDraft()}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onPaste={(event) => {
        if (!pasteIntoGridOnPaste) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        pasteIntoGrid(event.clipboardData.getData("text/plain"));
      }}
      onKeyDown={(event) => {
        handleEditorKeyDown(
          event,
          { commit: (_, options) => commitDraft(options?.move), cancel },
          () => draft,
        );
      }}
    />
  );
};

interface TextEditorOptions<TData extends RowData> {
  format?: (value: unknown) => string;
  /** Text to value; return `undefined` to reject (the edit is cancelled). Default: the column's `parseValue`, else the text. */
  parse?: (text: string, row: TData) => unknown;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  /** Paste inside the input pastes into the grid (TSV across cells) instead of into the input. */
  pasteIntoGrid?: boolean;
}

const defaultFormat = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value);

/**
 * Inline text editor.
 *
 * @param {TextEditorOptions<TData>} options Formatting and parsing.
 * @return {GridEditor<TData>} The editor.
 */
export const textEditor = <TData extends RowData = RowData>({
  format = defaultFormat,
  parse,
  inputMode,
  pasteIntoGrid = false,
}: TextEditorOptions<TData> = {}): GridEditor<TData> => ({
  kind: "inline",
  startsOnType: true,
  render: (props) => (
    <TextInputEditor
      {...props}
      format={format}
      parse={(text) =>
        parse ? parse(text, props.row) : props.parseValue(text)
      }
      inputMode={inputMode}
      pasteIntoGridOnPaste={pasteIntoGrid}
    />
  ),
});

/**
 * A number typed without a format: `1234.5`, `1234,5` or a blank (null); anything else is rejected (undefined).
 *
 * @param {string} text The typed text.
 * @return {number | null | undefined} The number.
 */
const parsePlainNumber = (text: string): number | null | undefined => {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  const number = Number(trimmed.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(number) ? number : undefined;
};

/**
 * Inline number editor. Typed text goes through the column's `parseValue` (e.g. the user's number format, as a paste
 * does); a column without one accepts `1234.5`, `1234,5` and blanks (null). A rejected value cancels the edit.
 *
 * @param {Omit<TextEditorOptions<TData>, 'inputMode'>} options Formatting and parsing.
 * @return {GridEditor<TData>} The editor.
 */
export const numberEditor = <TData extends RowData = RowData>(
  options: Omit<TextEditorOptions<TData>, "inputMode"> = {},
): GridEditor<TData> => ({
  ...textEditor<TData>({ ...options, inputMode: "decimal" }),
  parseText: parsePlainNumber,
});

interface EditorHostProps<TData extends RowData> {
  editor: GridEditor<TData>;
  props: GridEditorProps<TData>;
}

/**
 * Renders a column's editor. A component (not a plain call) so editors can use hooks.
 *
 * An overlay that `leavesOnTab` or `pastesIntoGrid` is wrapped in an element without a box: its keys and pastes bubble
 * here through React's tree even though the overlay is portaled, out of reach of the grid's own handlers. Stopping the
 * event also keeps it from a containing focus scope's document listener.
 */
export const EditorHost = <TData extends RowData>({
  editor,
  props,
}: EditorHostProps<TData>) => {
  const content = editor.render?.(props) ?? null;
  if (
    editor.kind !== "overlay" ||
    !(editor.leavesOnTab || editor.pastesIntoGrid)
  ) {
    return <>{content}</>;
  }
  return (
    <div
      className="contents"
      onKeyDown={(event) => {
        if (
          !editor.leavesOnTab ||
          event.key !== "Tab" ||
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        props.close({ move: event.shiftKey ? "left" : "right" });
      }}
      onPaste={(event) => {
        if (!editor.pastesIntoGrid || event.defaultPrevented) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        props.pasteIntoGrid(event.clipboardData.getData("text/plain"));
      }}
    >
      {content}
    </div>
  );
};

/**
 * An editor shown over the cell while it is edited — a popover, a menu or a dialog anchored to `cellRef`. It exists only
 * during the edit, so the column's cell stays a plain display and the grid owns opening, closing and focus.
 *
 * @param {(props: GridEditorProps<TData>) => React.ReactNode} render The editor, open for as long as it is rendered.
 * @param {Pick<GridEditor, 'startsOnType' | 'leavesOnTab' | 'pastesIntoGrid'>} options Whether typing on the selected cell
 * starts editing, whether Tab leaves the editor for the next cell, and whether a paste goes into the grid.
 * @return {GridEditor<TData>} The editor.
 */
export const overlayEditor = <TData extends RowData = RowData>(
  render: (props: GridEditorProps<TData>) => React.ReactNode,
  {
    startsOnType = false,
    leavesOnTab = false,
    pastesIntoGrid = false,
  }: Pick<GridEditor, "startsOnType" | "leavesOnTab" | "pastesIntoGrid"> = {},
): GridEditor<TData> => ({
  kind: "overlay",
  startsOnType,
  leavesOnTab,
  pastesIntoGrid,
  render,
});
