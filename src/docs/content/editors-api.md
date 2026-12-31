---
title: "Editors API"
description: "Reference textEditor, numberEditor, overlayEditor, the GridEditor and GridEditorProps interfaces, edit triggers, handleEditorKeyDown and gridCellInputClassName."
summary: "Reference the built-in editors, the GridEditor contract, and editor helpers."
seoTitle: "Gigatable Editors API | React Data Grid Docs"
seoDescription: "Reference textEditor, numberEditor, overlayEditor, the GridEditor and GridEditorProps interfaces, edit triggers, handleEditorKeyDown and gridCellInputClassName."
section: "reference"
sectionTitle: "Reference"
keywords:
  [
    "editors",
    "textEditor",
    "numberEditor",
    "overlayEditor",
    "GridEditor",
    "GridEditorProps",
    "handleEditorKeyDown",
  ]
audience: "consumer"
---

# Editors API

An editor is the value of a column's `editor` option. All editor exports come from the local `./gigatable` barrel. For a walkthrough, see [Custom Editors](/docs/custom-inputs/).

```tsx
import {
  gridCellInputClassName,
  handleEditorKeyDown,
  numberEditor,
  overlayEditor,
  textEditor,
  type GridEditor,
  type GridEditorProps,
  type GridEditTrigger,
  type GridMove,
} from "./gigatable";
```

## `textEditor(options?)`

```ts
function textEditor<TData extends RowData = RowData>(options?: {
  format?: (value: unknown) => string;
  parse?: (text: string, row: TData) => unknown;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  pasteIntoGrid?: boolean;
}): GridEditor<TData>;
```

An inline `<input>` that fills the cell. It returns `{ kind: "inline", startsOnType: true, render }`.

| Option          | Default                                                  | Description                                                                   |
| --------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `format`        | `null` and `undefined` become `""`, else `String(value)` | Value to the text the input starts with                                       |
| `parse`         | the column's `parseValue`, else the text                 | Text to the stored value. Return `undefined` to reject: the edit is cancelled |
| `inputMode`     | —                                                        | The input's `inputMode` attribute                                             |
| `pasteIntoGrid` | `false`                                                  | A paste inside the input ends the edit and pastes into the grid instead       |

Behaviour:

- Type-to-edit starts with the typed character and the caret at the end.
- Enter, F2, double-click and Alt/Option+click start with the current value selected; an Alt/Option+drag starts with the dragged characters selected.
- Enter and Shift+Enter commit and move down or up. Tab and Shift+Tab commit and move right or left. Escape cancels.
- Blur commits without moving.

```tsx
{ accessorKey: "name", editor: textEditor() }
{ accessorKey: "sku", editor: textEditor<Product>({ parse: (text) => text.trim().toUpperCase() }) }
```

## `numberEditor(options?)`

```ts
function numberEditor<TData extends RowData = RowData>(options?: {
  format?: (value: unknown) => string;
  parse?: (text: string, row: TData) => unknown;
  pasteIntoGrid?: boolean;
}): GridEditor<TData>;
```

`textEditor` with `inputMode: "decimal"` and a `parseText` fallback. Typed text goes through `parse`, else the column's `parseValue`, else the built-in parser: it accepts `1234.5` and `1234,5`, ignores whitespace, turns blank text into `null`, and rejects anything else, which cancels the edit.

```tsx
{ accessorKey: "age", editor: numberEditor() }
```

The fallback parser applies to typed and pasted text alike. A column's own `parseValue` takes precedence over it.

## `overlayEditor(render, options?)`

```ts
function overlayEditor<TData extends RowData = RowData>(
  render: (props: GridEditorProps<TData>) => React.ReactNode,
  options?: {
    startsOnType?: boolean;
    leavesOnTab?: boolean;
    pastesIntoGrid?: boolean;
  },
): GridEditor<TData>;
```

Builds a `kind: "overlay"` editor: `render` is mounted for as long as the cell is edited, while the cell keeps showing its value. All three options default to `false`.

| Option           | Description                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `startsOnType`   | Typing a printable character on the selected cell opens the editor; the key is `props.initialInput`            |
| `leavesOnTab`    | Tab and Shift+Tab the editor does not handle end the edit without saving and move to the next or previous cell |
| `pastesIntoGrid` | A paste the editor does not handle ends the edit and pastes into the grid from the active cell                 |

With `leavesOnTab` or `pastesIntoGrid`, the overlay is wrapped in an element without a box (`display: contents`) that catches those events as they bubble through React's tree, including from a portal. An editor that calls `preventDefault()` on the Tab or paste keeps it.

## `GridEditor<TData>`

```ts
interface GridEditor<TData extends RowData = RowData> {
  kind: "inline" | "overlay" | "value";
  render?: (props: GridEditorProps<TData>) => React.ReactNode;
  startsOnType?: boolean;
  parseText?: (text: string) => unknown;
  leavesOnTab?: boolean;
  pastesIntoGrid?: boolean;
}
```

| Field            | Description                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`           | `"inline"`: `render` replaces the cell content. `"overlay"`: `render` is shown next to the cell. `"value"`: nothing opens; the cell only takes values from paste, fill, clear and undo |
| `render`         | Returns the editor UI. Called only while the cell is edited                                                                                                                            |
| `startsOnType`   | Typing a printable character starts editing. Default: `true` for `"inline"`, `false` otherwise                                                                                         |
| `parseText`      | Parses typed text for a column without a `parseValue`. Feeds `props.parseValue`                                                                                                        |
| `leavesOnTab`    | `"overlay"` only. See `overlayEditor`                                                                                                                                                  |
| `pastesIntoGrid` | `"overlay"` only. See `overlayEditor`                                                                                                                                                  |

`RowData` is TanStack Table's row constraint: any object or array row. An editor that does not read the row is a plain `GridEditor` and fits any table. One that does is `GridEditor<TRow>`. Create editors at module scope: a new editor object changes the column definition's identity.

## `GridEditorProps<TData>`

What `render` receives.

```ts
interface GridEditorProps<TData extends RowData = RowData> {
  value: unknown;
  row: TData;
  rowId: string;
  columnId: string;
  initialInput: string | null;
  initialSelection: GridTextRange | null;
  trigger: GridEditTrigger;
  cellRef: React.RefObject<HTMLTableCellElement | null>;
  parseValue: (text: string) => unknown;
  commit: (value: unknown, options?: { move?: GridMove }) => void;
  close: (options?: { move?: GridMove }) => void;
  cancel: () => void;
  pasteIntoGrid: (text: string) => void;
}
```

| Prop                | Description                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| `value`             | The cell's current value                                                                                 |
| `row`               | The row's original data                                                                                  |
| `rowId`, `columnId` | The edited cell                                                                                          |
| `initialInput`      | The printable key that started the edit, or `null`                                                       |
| `initialSelection`  | `{ start, end }` character offsets from an Alt/Option+drag over the cell's text, or `null`               |
| `trigger`           | What started the session                                                                                 |
| `cellRef`           | The `<td>`. Anchor popovers to it                                                                        |
| `parseValue`        | The column's `parseValue` bound to this row; without one, the editor's `parseText`, else the text itself |
| `commit`            | Writes `value` when it differs and ends the session. `move` then moves the selection like Enter or Tab   |
| `close`             | Ends the session for an editor that saved the value itself                                               |
| `cancel`            | Ends the session without saving                                                                          |
| `pasteIntoGrid`     | Ends the session and pastes the text from the active cell, like Ctrl/Cmd+V on a selected cell            |

A session can end only once. Calls made after it ended, for example a blur that fires after Enter already committed, are ignored.

With `autoEditOnNavigate`, a `commit` or `close` with `move` opens the editor of the destination cell.

## `GridEditTrigger`

```ts
type GridEditTrigger =
  | "enter"
  | "f2"
  | "type"
  | "double-click"
  | "alt-click"
  | "navigate"
  | "api";
```

| Value            | Started by                                                                     |
| ---------------- | ------------------------------------------------------------------------------ |
| `"enter"`        | Enter, or Alt/Option+ArrowDown on an overlay editor                            |
| `"f2"`           | F2                                                                             |
| `"type"`         | A printable key; `initialInput` is set                                         |
| `"double-click"` | A double-click                                                                 |
| `"alt-click"`    | Alt/Option+click or drag; `initialSelection` may be set                        |
| `"navigate"`     | Arriving from another edit with `autoEditOnNavigate`                           |
| `"api"`          | `table.startCellEditing` or `useGigatableCellActions().edit` without a trigger |

## `GridMove`

```ts
type GridMove = "up" | "down" | "left" | "right";
```

Where the selection goes after a commit. `"left"` and `"right"` wrap to the previous or next row at the end of a row.

## `handleEditorKeyDown`

```ts
function handleEditorKeyDown(
  event: React.KeyboardEvent,
  editor: Pick<GridEditorProps, "commit" | "cancel">,
  getValue: () => unknown,
  options?: { enter?: boolean | "without-shift" },
): boolean;
```

The key handling every editor shares. Returns `true` when it handled the key; handled keys get `preventDefault()` and `stopPropagation()`, so a host dialog does not see an Escape that only meant "cancel this edit".

| Key         | Action                                  |
| ----------- | --------------------------------------- |
| Enter       | `commit(getValue(), { move: "down" })`  |
| Shift+Enter | `commit(getValue(), { move: "up" })`    |
| Tab         | `commit(getValue(), { move: "right" })` |
| Shift+Tab   | `commit(getValue(), { move: "left" })`  |
| Escape      | `cancel()`                              |

`options.enter` controls Enter:

- `true` (default): Enter and Shift+Enter commit.
- `"without-shift"`: Enter commits and moves down; Shift+Enter is left to the editor, for a new line in a textarea.
- `false`: Enter is never handled.

Alt+Enter and Enter during IME composition are never handled.

To validate before committing, pass your own `commit`:

```tsx
onKeyDown={(event) =>
  handleEditorKeyDown(
    event,
    {
      commit: (_value, options) => {
        const parsed = props.parseValue(draft);
        if (parsed === undefined) props.cancel();
        else props.commit(parsed, options);
      },
      cancel: props.cancel,
    },
    () => draft,
  )
}
```

## `gridCellInputClassName`

```ts
const gridCellInputClassName: string;
```

Tailwind classes for an input that fills a cell while it is edited: full width and height, no margin, border, padding, background or outline, the cell's font and colour, and no number spin buttons. Add text alignment yourself.

```tsx
<input className={`${gridCellInputClassName} text-right`} />
```

## `isEditableElement`

```ts
function isEditableElement(element: Element | null): boolean;
```

`true` for inputs, textareas, selects and contenteditable elements. The grid uses it to leave keys, clipboard events and undo to such elements; use it in your own handlers around the grid for the same check.

## Related

- [Custom Editors](/docs/custom-inputs/) for worked examples.
- [Column Options](/docs/column-metadata/) for `parseValue`, `canEditCell` and `opensOnNavigate`.
- [Optional Cells](/docs/optional-cells/) for select, date, slider, popover and dialog editors.
- [Hooks & Helpers](/docs/hooks-context-api/) for `useGigatableCellActions`.
