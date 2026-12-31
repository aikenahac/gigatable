---
title: "Context Menu & Quick Edit"
description: "Use Gigatable's built-in right-click Copy and Paste menu and its quick-edit gestures: type-to-edit, F2, Alt-click partial selection and auto-edit on navigate."
summary: "The right-click Copy/Paste menu and every gesture that starts an edit."
seoTitle: "Gigatable Context Menu and Quick Edit | React Grid Docs"
seoDescription: "Use Gigatable's built-in right-click Copy and Paste menu and its quick-edit gestures: type-to-edit, F2, Alt-click partial selection and auto-edit on navigate."
section: "customization"
sectionTitle: "Customization"
keywords:
  [
    "context menu",
    "quick edit",
    "type-to-edit",
    "onClipboardError",
    "autoEditOnNavigate",
    "opensOnNavigate",
  ]
audience: "consumer"
---

# Context Menu & Quick Edit

The grid has a built-in right-click menu for the clipboard and several gestures that open a cell's editor without a double-click. None of them need a prop to switch on; they follow the table options and the column's `editor`.

## Context Menu

Right-clicking a body cell opens a menu at the pointer with **Copy** and, when the table has `enableCellPaste: true`, **Paste**. Each item shows its shortcut (`⌘C` / `Ctrl+C`).

- Right-clicking inside the current range keeps the range. Right-clicking outside it selects that cell first.
- Copy writes the same TSV as Ctrl/Cmd+C through `navigator.clipboard.writeText`.
- Paste reads `navigator.clipboard.readText()` and pastes from the active cell, exactly like Ctrl/Cmd+V.
- ArrowUp and ArrowDown move between items, Escape and Tab close the menu, and focus returns to the active cell.
- The menu closes on an outside press, a scroll, a window resize or a window blur.
- Right-clicking an input, textarea, select or contenteditable inside a cell keeps the browser's own menu.

The menu is portalled to `document.body` and carries the grid's theme variables, so it matches the `theme` you pass to `<table.Grid>`.

### Clipboard errors

Reading the clipboard from a menu needs the browser's permission and a secure context. When the read fails, the grid calls `onClipboardError` and pastes nothing. Ctrl/Cmd+V does not use that API and keeps working.

```tsx
<table.AppTable>
  <table.Grid
    aria-label="Orders"
    onClipboardError={() => {
      showToast("Allow clipboard access, or press Ctrl/Cmd+V to paste.");
    }}
  />
</table.AppTable>
```

A failed Copy from the menu is ignored silently.

## Gestures That Start an Edit

All of them require the cell to be editable: its column has an `editor`, and `canEditCell`, if set, allows the row.

| Gesture                          | Editors                        | Starts with                           |
| -------------------------------- | ------------------------------ | ------------------------------------- |
| Enter or F2                      | inline, overlay                | Current value selected                |
| Double-click                     | inline, overlay                | Current value selected                |
| Any printable key                | editors with `startsOnType`    | The typed character, caret at the end |
| Alt/Option+click                 | inline, overlay                | Current value selected                |
| Alt/Option+drag across the text  | inline                         | The dragged characters selected       |
| Alt/Option+ArrowDown             | overlay                        | The picker open                       |
| Enter or Tab out of another edit | all, with `autoEditOnNavigate` | Current value selected                |

The selection and caret behaviour describes `textEditor()` and `numberEditor()`; a custom editor decides what to do with `initialInput` and `initialSelection`. See [Custom Editors](/docs/custom-inputs/).

### Type-to-edit

Pressing a printable key on the selected cell opens the editor with that character as its first input, replacing the old value. It applies to inline editors by default and to overlay editors created with `startsOnType: true`. Keys pressed with Ctrl, Cmd or Alt do not start an edit.

### Enter, F2 and double-click

These open the editor on the existing value. In the stock editors the whole value starts selected, so typing replaces it and an arrow key places the caret.

### Alt/Option+click and partial text

Holding Alt/Option and clicking a cell selects it and opens its editor in one gesture. On a cell with an inline editor, dragging before releasing selects part of the displayed text, and the editor opens with those characters selected. Use it to replace a few characters of a long value.

### Alt/Option+ArrowDown

On a cell whose editor is an overlay (a select, a date picker, a popover), Alt/Option+ArrowDown opens it, like the dropdown shortcut in a spreadsheet. Plain ArrowDown still moves the selection.

## Auto-Edit on Navigate

By default, committing an edit with Enter or Tab moves the selection and leaves the next cell closed. With `autoEditOnNavigate: true`, the editor of the cell it lands on opens, so a row of values can be entered without pressing Enter between them.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  autoEditOnNavigate: true,
});
```

The streak follows these rules:

- Enter moves down and Shift+Enter up; Tab moves right, Shift+Tab left, wrapping to the next or previous row.
- Tabbing across columns that cannot be edited keeps the streak alive until the next editable cell.
- Escape, an arrow key, a pointer press, or Tab from an editable cell that was not being edited ends it.

Columns opt out with `opensOnNavigate`. The cell is still selected on arrival, but its editor stays closed. Use it for dialogs and other heavy editors.

```tsx
const columns: GigatableColumnDef<Order>[] = [
  { accessorKey: "sku", header: "SKU", editor: textEditor() },
  { accessorKey: "quantity", header: "Qty", editor: numberEditor() },
  {
    accessorKey: "notes",
    header: "Notes",
    editor: notesDialogEditor,
    opensOnNavigate: false,
  },
  {
    accessorKey: "price",
    header: "Price",
    editor: numberEditor(),
    opensOnNavigate: (row) => !row.priceLocked,
  },
];
```

## Starting an Edit from Code

`table.startCellEditing(rowId, columnId)` opens an editor from outside the grid and returns `false` when the cell cannot be edited. Inside a cell renderer, `useGigatableCellActions().edit()` does the same for its own cell.

```tsx
<button onClick={() => table.startCellEditing(order.id, "quantity")}>
  Edit quantity
</button>
```

See [Keyboard Shortcuts](/docs/keyboard-shortcuts/) for the full key map and [Hooks & Helpers](/docs/hooks-context-api/) for cell actions.
