---
title: "Selection & Navigation"
description: "Configure range, single-column and single-cell selection with gridSelectionMode, and drive mouse, keyboard and programmatic navigation in a virtualized grid."
summary: "Configure range, single-column, and single-cell selection."
seoTitle: "Cell Selection and Keyboard Navigation | Gigatable"
seoDescription: "Configure range, single-column and single-cell selection with gridSelectionMode, and drive mouse, keyboard and programmatic navigation in a virtualized grid."
section: "guides"
sectionTitle: "Guides"
keywords:
  ["selection", "range", "keyboard", "arrow", "tab", "gridSelectionMode"]
audience: "consumer"
---

# Selection & Navigation

Selection is the foundation for clipboard, fill, clearing, and keyboard editing. It is always on: every grid has an active cell and keyboard navigation without any option.

## Selection Modes

`gridSelectionMode` sets how far a selection can grow. It constrains every selection change, including pointer drags.

| Mode       | Selection                                      |
| ---------- | ---------------------------------------------- |
| `"range"`  | Any rectangle. The default.                    |
| `"column"` | A range that stays in the anchor cell's column |
| `"cell"`   | One cell at a time                             |

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  gridSelectionMode: "column",
});
```

Use `"column"` for workflows where cross-column edits would be unsafe. Dragging, Shift+click and Shift+Arrow all stay in the column where the selection started.

## Mouse and Keyboard

- Click selects a cell. Drag, Shift+click or Shift+Arrow extends the range; the anchor stays put while the other corner moves.
- Arrow keys move the active cell. With Ctrl/Cmd they jump to the edge of the grid.
- Tab and Shift+Tab move to the next and previous cell and continue on the next or previous row at the end of a row.
- Home and End go to the first and last cell of the row; with Ctrl/Cmd, to the first and last cell of the grid.
- PageUp and PageDown move one page of rows.
- Ctrl/Cmd+A selects everything.
- Escape collapses a range onto the active cell.

The full list is in [Keyboard Shortcuts](/docs/keyboard-shortcuts/).

## Selection and Editing

- Enter, F2, double-click or typing edits the active cell.
- Delete or Backspace clears editable cells in the selection when `enableCellClear` is set.
- Copy serializes the selected rectangle as TSV.
- Paste begins at the top-left cell of the selection, or repeats into a larger selected range.
- The fill handle sits at the bottom of the range, in the active cell's column.

Read-only cells can still be selected and copied. Writes skip columns without an `editor`.

## Programmatic Selection

The table carries the navigation APIs. Rows are addressed by id (your `getRowId`) and columns by column id.

```tsx
table.getActiveCell(); // { rowId, columnId } | null
table.getActiveCellBounds(); // { minRowIndex, maxRowIndex, minColumnIndex, maxColumnIndex } | null

table.selectGridCell("row-42", "name"); // select one cell, scroll to it, focus it
table.extendCellSelectionTo("row-50", "score"); // move the range's other corner
table.moveActiveCell("down", { extend: true }); // like Shift+ArrowDown
table.moveActiveCell("right", { jump: true }); // like Ctrl/Cmd+ArrowRight
table.requestGridFocus({ rowId: "row-42", columnId: "name" }); // scroll to a cell and focus the active cell
```

Bounds are display indexes: rows in rendered order, columns in the order start-pinned, unpinned, end-pinned.

## Read the Selection

Selection lives in the table's store, not in React state, so moving it does not re-render the component that called `useGigatable`. Read it where it is drawn:

```tsx
import { useSelector } from "@tanstack/react-store";
import type { GigatableTable } from "./gigatable";

function SelectionStatus({ table }: { table: GigatableTable<Row> }) {
  const rowCount = useSelector(table.atoms.cellSelection, () => {
    const bounds = table.getActiveCellBounds();
    return bounds ? bounds.maxRowIndex - bounds.minRowIndex + 1 : 0;
  });
  return <span>{rowCount} rows selected</span>;
}
```

Only `SelectionStatus` re-renders, and only when the number it returns changes. Avoid returning selection state from the `selector` argument of `useGigatable` in a large component: that re-renders the whole component on every key press.

## Virtualized Navigation

Keyboard navigation can move to rows and columns that are not mounted. The grid scrolls the target into view through its row and column virtualizers, clear of the sticky header, footer and pinned columns, and then focuses it. The active row and column stay mounted however far they scroll away, so the active cell keeps DOM focus and key presses keep arriving.

## Focus

The grid moves DOM focus only when it moved the selection itself: a key press, a pointer press, a finished edit, a closed context menu. A re-render or a data refresh never steals focus. Exactly one cell is a tab stop: the active cell, or the first cell while nothing is selected. Tabbing into the grid lands there, and the grid takes a single stop in the page's tab order.

Keyboard, clipboard and pointer events that come from outside the grid's DOM, such as a dialog or popover rendered through a portal, are ignored.

## Accessibility

The grid renders a `<table role="grid">` with `aria-rowcount`, `aria-colcount`, row and column indexes, and `aria-selected` on cells in the range. Pass `aria-label` to `<table.Grid />` to name it. Keep interactive controls inside cells keyboard-operable: when a button or link inside a cell has focus, Enter, Space and typing belong to it rather than to the grid.
