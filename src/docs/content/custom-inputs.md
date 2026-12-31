---
title: "Custom Editors"
description: "Write inline and overlay cell editors for Gigatable: GridEditor, handleEditorKeyDown, overlayEditor, type-to-edit, initial selection and cell actions."
summary: "Build inline inputs, pickers, popovers, and dialogs as column editors."
seoTitle: "Custom React Data Grid Cell Editors | Gigatable"
seoDescription: "Write inline and overlay cell editors for Gigatable: GridEditor, handleEditorKeyDown, overlayEditor, type-to-edit, initial selection and cell actions."
section: "customization"
sectionTitle: "Customization"
keywords:
  [
    "editor",
    "GridEditor",
    "overlayEditor",
    "handleEditorKeyDown",
    "type-to-edit",
    "useGigatableCellActions",
  ]
audience: "consumer"
---

# Custom Editors

A column becomes editable by declaring an `editor`. The editor exists only while its cell is edited; the column's `cell` renderer stays a plain display. The table owns the edit session: an editor never opens or closes itself, it calls `commit`, `close` or `cancel`, and the table moves the selection and restores focus.

The core ships `textEditor()` and `numberEditor()`. Run `npx gigatable add cells` for editable starter source with select, date, slider, popover and dialog editors; see [Optional Cells](/docs/optional-cells/). This page covers writing your own. Exact signatures are in the [Editors API](/docs/editors-api/).

## Editor Kinds

| `kind`      | Rendering                                                           | Typical use                         |
| ----------- | ------------------------------------------------------------------- | ----------------------------------- |
| `"inline"`  | `render` replaces the cell content while editing                    | Inputs that fit in the cell         |
| `"overlay"` | `render` is mounted next to the cell, which keeps showing its value | Pickers, popovers, dialogs          |
| `"value"`   | Nothing opens                                                       | Cells written only by paste or fill |

## Inline Editors

An inline editor is a `GridEditor` object whose `render` returns an input. Render a component from it so the editor can use hooks.

```tsx
import { useState } from "react";
import {
  gridCellInputClassName,
  handleEditorKeyDown,
  type GridEditor,
  type GridEditorProps,
} from "./gigatable";

function UpperCaseInput(props: GridEditorProps) {
  const [draft, setDraft] = useState(
    props.initialInput?.toUpperCase() ?? String(props.value ?? ""),
  );
  return (
    <input
      autoFocus
      aria-label={`Edit ${props.columnId}`}
      className={gridCellInputClassName}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value.toUpperCase())}
      onFocus={(event) => {
        if (props.initialInput === null) event.currentTarget.select();
      }}
      onBlur={() => props.commit(draft)}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => handleEditorKeyDown(event, props, () => draft)}
    />
  );
}

export const upperCaseEditor: GridEditor = {
  kind: "inline",
  startsOnType: true,
  render: (props) => <UpperCaseInput {...props} />,
};
```

Use it like the stock editors:

```tsx
{ accessorKey: "code", header: "Code", editor: upperCaseEditor }
```

What each part does:

- `autoFocus` moves focus into the editor. If focus stays on the cell, the next key press cancels the edit, so every editor must take focus.
- `gridCellInputClassName` makes the input fill the cell with the cell's own font and no border, so the value does not shift when the editor opens. Add text alignment yourself.
- `handleEditorKeyDown(event, props, getValue)` implements the shared keys: Enter and Shift+Enter commit and move down or up, Tab and Shift+Tab commit and move right or left, Escape cancels. It returns `true` when it handled the key.
- `onBlur` commits without moving, so clicking elsewhere saves.
- Stopping `mousedown` and `dblclick` keeps clicks inside the input from reaching the grid's selection handlers.

`commit(value)` writes only when the value differs from the current one, then ends the session. Editors that do not read the row are typed `GridEditor` and fit any table; one that reads `props.row` is `GridEditor<TRow>`.

### Multi-line inputs

Pass `{ enter: "without-shift" }` so Enter commits and Shift+Enter is left to the textarea:

```tsx
onKeyDown={(event) =>
  handleEditorKeyDown(event, props, () => draft, { enter: "without-shift" })
}
```

`{ enter: false }` leaves every Enter to the editor; Tab and Escape still work.

### Validating

Run the text through the column's parser and cancel when it is rejected:

```tsx
const commitDraft = () => {
  const parsed = props.parseValue(draft);
  if (parsed === undefined) props.cancel();
  else props.commit(parsed);
};
```

`props.parseValue(text)` is the column's `parseValue` bound to the row. Without one it is the editor's `parseText`, and without that the text itself.

## Type-to-Edit

Pressing a printable key on a selected cell starts editing when the editor's `startsOnType` is `true`. It defaults to `true` for inline editors and `false` for overlay editors. The key arrives as `props.initialInput`; every other trigger passes `null`.

- Seed the draft with `initialInput` and leave the caret at the end, as above.
- When it is `null`, start from the current value and select it.

`props.trigger` tells the editor what opened it: `"enter"`, `"f2"`, `"type"`, `"double-click"`, `"alt-click"`, `"navigate"` or `"api"`.

## Initial Selection

Alt/Option+dragging across the text of a cell with an inline editor opens the editor with the dragged characters selected. The offsets arrive as `props.initialSelection` (`{ start, end }`), or `null` for every other gesture, including a plain Alt/Option+click.

```tsx
onFocus={(event) => {
  const input = event.currentTarget;
  if (props.initialSelection && props.initialInput === null) {
    input.setSelectionRange(
      Math.min(props.initialSelection.start, input.value.length),
      Math.min(props.initialSelection.end, input.value.length),
    );
  } else if (props.initialInput === null) {
    input.select();
  }
}}
```

The offsets refer to the displayed text, so clamp them when the editor formats the value differently.

## Overlay Editors

`overlayEditor(render, options)` builds an editor that is shown over the grid while the cell keeps its display. Anchor it to `props.cellRef`, give it focus, and end the session with `commit` or `cancel`.

```tsx
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { overlayEditor, type GridEditorProps } from "./gigatable";

const ratings = [1, 2, 3, 4, 5];

function RatingPicker({ cellRef, commit, cancel }: GridEditorProps) {
  const [position, setPosition] = useState<{ left: number; top: number }>();

  useLayoutEffect(() => {
    const rect = cellRef.current?.getBoundingClientRect();
    if (rect) setPosition({ left: rect.left, top: rect.bottom + 4 });
  }, [cellRef]);

  if (!position) return null;
  return createPortal(
    <div
      role="group"
      aria-label="Rating"
      className="fixed z-50 flex gap-1 rounded-md border bg-white p-1 shadow-lg"
      style={position}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          cancel();
        }
      }}
    >
      {ratings.map((rating, index) => (
        <button
          key={rating}
          type="button"
          autoFocus={index === 0}
          onClick={() => commit(rating)}
        >
          {rating}
        </button>
      ))}
    </div>,
    document.body,
  );
}

export const ratingEditor = overlayEditor(
  (props) => <RatingPicker {...props} />,
  { leavesOnTab: true },
);
```

The three options all default to `false`:

| Option           | Effect                                                                                             | Use for                                 |
| ---------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `startsOnType`   | Typing on the selected cell opens the editor with the key as `initialInput`                        | Search lists, typeahead menus           |
| `leavesOnTab`    | Tab and Shift+Tab the editor does not handle end the edit without saving and move to the next cell | Pickers that are done once you pick     |
| `pastesIntoGrid` | A paste while the editor is open ends the edit and pastes into the grid from the active cell       | Pickers with no text field of their own |

Leave `leavesOnTab` off for forms and dialogs, where Tab moves between fields.

Rules for overlay editors:

- **Take focus.** Focus an element inside the overlay when it mounts.
- **Dismiss yourself.** The grid does not close an overlay on an outside press. Call `cancel()` or `commit()` from a document `pointerdown` listener or a backdrop.
- **Keys stay yours.** The grid ignores key events whose target is outside its own DOM, so a portalled overlay handles its own Escape, arrows and Enter.
- **`close()` for self-saving editors.** An editor that persisted the value itself calls `close({ move })` instead of `commit`.

Overlay editors open on Enter, F2, double-click, Alt/Option+click and Alt/Option+ArrowDown.

## Value-Only Columns

An editor of kind `"value"` renders nothing and never opens. The column still counts as editable, so paste, fill, clear, undo and `table.writeCells` write it. Use it for cells that are changed by a control in the display cell or by bulk operations only.

```tsx
import type { GridEditor } from "./gigatable";

const valueOnly: GridEditor = { kind: "value" };

{ accessorKey: "done", header: "Done", editor: valueOnly, cell: DoneCell }
```

## Display Cells with Controls

`useGigatableCellActions()` gives a cell renderer two actions for its own cell: `edit()` opens the column's editor and `write(value)` writes a value without opening it. Writes are recorded for undo like any edit. The hook returns `null` outside a grid, so the same component renders elsewhere.

```tsx
import { useGigatableCellActions } from "./gigatable";

function DoneCell({ getValue }: { getValue: () => unknown }) {
  const actions = useGigatableCellActions();
  const done = getValue() === true;
  return (
    <input
      type="checkbox"
      aria-label="Done"
      checked={done}
      onChange={() => actions?.write(!done)}
    />
  );
}
```

Buttons, links, inputs and elements with `role="button"`, `"checkbox"`, `"switch"` or `"link"` inside a cell keep their own pointer and keyboard handling: pressing one selects the cell without starting a drag, and Enter or Space go to the control.

Continue with [Optional Cells](/docs/optional-cells/) for ready-made editors, or the [Editors API](/docs/editors-api/) for the full contract.
