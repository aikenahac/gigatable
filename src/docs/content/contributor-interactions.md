---
title: "Interaction Internals"
description: "Trace selection, editing, clipboard, fill, and history. Architecture and contribution guidance for Gigatable’s React data grid source."
summary: "Trace selection, editing, clipboard, fill, and history. Architecture and contribution guidance for Gigatable’s React data grid source."
seoTitle: "Interaction Internals | Gigatable Contributor Docs"
seoDescription: "Trace selection, editing, clipboard, fill, and history. Architecture and contribution guidance for Gigatable’s React data grid source."
section: "contributing"
sectionTitle: "Contributing"
keywords:
  ["interactions", "selection", "editing", "clipboard", "fill", "history"]
audience: "contributor"
---

# Interaction Internals

Each interaction is a TanStack Table feature in `src/gigatable/features/`. The feature owns the logic and exposes table APIs. `grid/gigatable-grid.tsx` decides which DOM event calls which API. This page walks through both sides.

## Interaction map

```mermaid
graph TD
  Keys["handleKeyDown"] --> Nav["grid-navigation-feature"]
  Keys --> Edit["grid-editing-feature"]
  Keys --> Clip["grid-clipboard-feature"]
  Keys --> Hist["grid-history-feature"]
  Pointer["bodyHandlers and usePointerDrag"] --> Nav
  Pointer --> Edit
  Pointer --> Fill["grid-fill-feature"]
  ClipEvents["onCopy, onCut, onPaste, context menu"] --> Clip
  EditorUI["Editor commit, close, cancel"] --> Edit
  Clip --> Write["table.writeCells"]
  Fill --> Write
  Edit --> Write
  Write --> Record["recordCellChanges"]
  Write --> Callback["onCellsChange"]
  Hist --> Replay["table.replayCellChanges"]
  Replay --> Callback
```

## Where events are handled

Handlers sit on the grid's own elements, not on `window` or `document`:

| Element                      | Handlers                                                              |
| ---------------------------- | --------------------------------------------------------------------- |
| Outer `.gt-grid` div         | `onKeyDown`, `onCopy`, `onCut`, `onPaste`, `onBlur`                   |
| `<tbody>`                    | `onMouseDown`, `onClick`, `onDoubleClick`, `onContextMenu`, `onFocus` |
| Resize handle in each header | `onMouseDown`, `onTouchStart`, `onDoubleClick`                        |
| `window`                     | `mousemove` and `mouseup`, only while a selection or fill drag runs   |

React events from portals bubble through the React tree, so a dialog opened from a cell would otherwise reach the grid's handlers. Every handler checks that the event target is inside the grid's scroll element (`findCell`, `scrollElement.contains`) and ignores it otherwise. Handlers also ignore targets for which `isEditableElement` is true: inputs, textareas, selects and contenteditable elements keep their own keys, clipboard and undo.

Cells carry `data-row-id`, `data-column-id`, `data-row-index` and `data-column-index`. `findCell` resolves an event target to its `<td>`, and handlers read ids from its dataset. No per-cell handlers are attached.

## Selection and navigation

Selection state is TanStack's `cellSelection` slice. `grid-navigation-feature.ts` constrains and moves it:

- `gridSelectionMode` is applied inside the feature's default `onCellSelectionChange`. `constrainCellSelection` keeps a single range, and for `"column"` pulls the focus corner back to the anchor's column, for `"cell"` back to the anchor itself. Because it wraps the state updater, pointer drags, Shift+click and keyboard extension all obey it.
- The feature sets `enableMultiCellRangeSelection: false` and `autoResetCellSelection: false`, so there is one rectangle and it survives every `data` replacement.
- The active cell is the anchor of the last range (`getActiveCell`). `getActiveCellBounds` returns the range in display indexes.
- `getGridColumns` returns visible leaf columns in render order: start-pinned, center, end-pinned. `getGridRowIndexes` and `getGridColumnIndexes` are memoized id → index maps, so lookups do not scan rows or columns.

`moveActiveCell(direction, { extend, jump, wrap })` computes the target from the anchor, or from the focus corner when extending. With nothing selected, or a selection that points at a row or column that no longer exists, it selects the first cell. It returns `false` when the move would leave the grid. Without `extend` it calls `selectGridCell`, which sets the focused cell and requests focus in one `batch`. With `extend` it calls `extendCellSelectionTo` and requests focus on wherever the constrained focus corner ended up.

Keyboard wiring in `handleKeyDown`:

| Key               | Call                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------- |
| Arrow keys        | `endGridEditStreak()`, then `moveActiveCell(move, { extend: shiftKey, jump: ctrl or meta })` |
| Tab / Shift+Tab   | `tabActiveCell(shiftKey)`                                                                    |
| Home / End        | `moveActiveCellToEdge("start" \| "end", ctrl or meta)`                                       |
| PageUp / PageDown | `moveActiveCellByRows(±page)`, where a page is the visible rows minus one                    |
| Ctrl/Cmd+A        | TanStack's `selectAllCells()`                                                                |
| Escape            | `endGridEditStreak()`, then `collapseCellSelection()`                                        |

Pointer wiring in `bodyHandlers.onMouseDown`: the cell's own TanStack handler, `cell.getSelectionStartHandler(document)`, starts the selection (and handles Shift+click). The grid then calls `requestGridFocus()` without a reveal target, so the click does not scroll, and starts `usePointerDrag("select")` unless Shift is held or the mode is `"cell"`. A press on a control inside the cell (`CELL_CONTROL_SELECTOR`: buttons, links, inputs, role-based controls) selects the cell but leaves focus and dragging to the control.

`bodyHandlers.onFocus` keeps the roving tab stop honest: focus arriving on a control inside a cell makes that cell active, tabbing into a grid with no active cell selects the cell that received focus, and focus landing on any other cell is redirected to the active one.

## Pointer drags

`usePointerDrag` in `grid-hooks.ts` serves both range selection and fill. `mousemove` only records the pointer position. A `requestAnimationFrame` loop does the work once per frame: it auto-scrolls when the pointer is within 32px of an edge (`edgeDelta`, measured inside the pinned columns and below the header), finds the cell under the clamped pointer with `elementFromPoint`, and calls `extendCellSelectionTo(rowId, columnId)` or `updateCellFill(rowIndex, columnIndex)`. On `mouseup` it follows the pointer one last time, removes the listeners, and for a fill calls `endCellFill()`. A drag still running at unmount is stopped.

## Editing sessions

`grid-editing-feature.ts` owns one session at a time in the `gridEditing` slice: `{ session, rowId, columnId, initialInput, initialSelection, trigger }`.

`startCellEditing(rowId, columnId, trigger, start)` returns `false` unless the column has an `editor`, `canEditCell` allows the row, and the editor's `kind` is not `"value"`. Otherwise it increments `table._gridEditSession`, makes the cell active, stores the session and requests focus with the cell as reveal target, so an edited cell is always scrolled fully into view.

The grid opens sessions from:

| Input                                                                                    | Trigger                                                                                          |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Enter, F2                                                                                | `"enter"`, `"f2"`                                                                                |
| A printable key, when the editor's `startsOnType` is true (default for `kind: "inline"`) | `"type"`, with `initialInput`                                                                    |
| Double-click                                                                             | `"double-click"`                                                                                 |
| Alt/Option+mousedown on an inline editor's cell                                          | `"alt-click"`, after `startTextRangeDrag` reports the dragged text offsets as `initialSelection` |
| Alt/Option+click on any other editable cell                                              | `"alt-click"`                                                                                    |
| Alt/Option+ArrowDown on an overlay editor's cell                                         | `"enter"`                                                                                        |
| An edit streak arriving on the cell                                                      | `"navigate"`                                                                                     |

`gigatable-cell.tsx` builds `GridEditorProps` only for the cell whose `editingSession` is non-zero and renders the editor through `EditorHost`: an inline editor replaces the cell content, an overlay editor renders beside it while the display stays. The props close over the session number:

- `commit(value, { move })` → `commitCellEdit(session, value, move)`
- `close({ move })` → `finishCellEdit(session, move)`
- `cancel()` → `cancelCellEdit(session)`
- `pasteIntoGrid(text)` → `cancelCellEdit(session)` then `pasteCellText(text)`

All three end functions return early when `session` is no longer the open one. A blur commit from an editor that already closed is therefore harmless.

`commitCellEdit` and `finishCellEdit` share `endCellEdit`: clear the session, write the value through `writeCells(..., "edit")` if there is one, then either request focus back on the cell or, with a `move`, call `moveActiveCell(move, { wrap })` (wrapping only for left and right) and request focus with `openEditor` set when the move succeeded and `autoEditOnNavigate` is on.

### Edit streaks

`table._gridEditStreak` records that the user is committing and moving. `tabActiveCell` continues the streak across cells that cannot be edited, and resets it when Tab leaves an editable cell that was not being edited. Arrow keys, Escape and any mouse press call `endGridEditStreak()`. When a focus request carries `openEditor`, `useGridFocusRequests` calls `autoEditActiveCell()` after focusing the cell, which opens the editor unless the column's `opensOnNavigate` says otherwise. Opening the next editor from the focus effect, rather than in the render that closes the previous one, is what lets an overlay editor return focus to its cell when it closes.

### Keys while editing

When a session is open, `handleKeyDown` returns immediately unless focus is on the cell itself. If focus is on the cell, no editor took it, so the grid cancels the session rather than lock the keyboard. Editors handle their own keys with `handleEditorKeyDown`: Enter and Shift+Enter commit and move down or up, Tab and Shift+Tab commit and move right or left, Escape cancels. Handled keys stop propagating. `EditorHost` adds Tab handling for overlay editors with `leavesOnTab` and paste forwarding for those with `pastesIntoGrid`.

## Writing cells

`writeCells(writes, source)` is the only way a value changes:

1. Look the row up in `getCoreRowModel().rowsById`; skip writes to rows that are gone.
2. Skip columns without an `editor` and rows `canEditCell` rejects. Column lookups are cached per column id for the call.
3. Skip writes where `isSameCellValue(oldValue, newValue)`. `null`, `undefined` and `""` are equal, and a number equals its string form.
4. If anything is left, call `recordCellChanges(changes)` and then `onCellsChange(changes, { source })`.

Each `CellChange` carries `rowId`, `rowIndex` (the index in `data`, not the sorted position), `columnId`, `oldValue`, `newValue` and `row`.

## Clipboard

Copy, cut and paste are native clipboard events on the grid's outer element, so Ctrl/Cmd+C, X and V need no key handling and no clipboard permission. `isClipboardTarget` rejects events from outside the grid, from editable elements, and while a session is open.

**Copy.** `copyCellSelection()` formats every cell in the active bounds with the column's `formatCopyValue`, or `String(value ?? "")`, serializes the matrix with `serializeTsv`, and remembers `{ text, columnIds, values }` in `table._gridCopyBuffer`. The handler puts the text on `event.clipboardData`. Cut does the same and then calls `clearCellSelection()` when `enableCellClear` is on. A single cell is copied as bare text; larger selections quote fields containing tabs, newlines or quotes and prefix values a spreadsheet would run as a formula with an apostrophe.

**Paste.** `pasteCellText(text)` returns an empty array unless `enableCellPaste` is on and there is an active cell. It then:

1. Normalizes line endings. If the text equals the last grid copy it reuses the copied values instead of re-parsing, otherwise `parseTsv`.
2. Sizes the paste with `getPasteArea`. A block smaller than the selection repeats to fill it.
3. Picks target columns. With `cellPasteMode: "column-aware"` (the default), a non-repeating paste of the grid's own last copy goes back into the columns it came from. Everything else goes left to right from the range's first column.
4. Builds one parser per column: `createPasteParser()` when the paste spans more than one row and the column has one, else `parseValue`, else the editor's `parseText`. A parser returning `undefined` rejects that cell.
5. Calls `writeCells(writes, "paste")`, selects the pasted block with `selectCellRange`, and calls `flashCells`.

Rows and columns beyond the end of the grid are clipped.

**Clear.** `clearCellSelection()` writes `getClearedValue(row)` or `null` to every editable column in the range with source `"clear"`. The grid calls it for Delete and Backspace when `enableCellClear` is on.

**Context menu.** Right-click selects the cell if it is outside the active range and opens `GigatableContextMenu`. Its Copy uses `navigator.clipboard.writeText`; its Paste, shown only with `enableCellPaste`, uses `navigator.clipboard.readText` and reports failures to `onClipboardError`.

## Fill

The fill handle is a `<span data-gigatable-fill-handle>` rendered in every cell and toggled with the `hidden` attribute. `computeRowState` sets `fillHandleColumn` on the last row of the active range, in the active cell's column, when `cellFillMode` is not `"none"`, no edit or fill is in progress, `getCanFillColumn` is true and the cell can be edited.

A mousedown on the handle starts `usePointerDrag("fill")`, which calls `startCellFill()`. That stores the `gridFill` slice: the column index, the range's top and bottom row indexes, a `null` direction and the hover position.

`updateCellFill(rowIndex, columnIndex)` locks the direction once. A single-direction mode has it from the start. With `"both"`, the first cell crossed decides: one in the fill column means vertical, one in the source's last row means horizontal. After that only the matching coordinate is tracked, so a vertical drag follows the pointer's row whichever column it is over.

`getFillTargetBounds` turns the drag into a rectangle. Dragging down, the target runs from the row after the selection's top to the pointer and the value comes from the top row. Dragging up, it runs from the pointer to the row above the selection's bottom and the value comes from the bottom row. Sideways, it covers the cells between the source column and the pointer in the bottom row. `computeRowState` exposes the rectangle and `getCellFillValue()` to rows, and cells in it render the preview with `formatFillPreview`.

`endCellFill()` clears the slice, writes the source value to every target cell whose column passes `getCanFillColumn` (an `editor` and `enableCellFill !== false`) with source `"fill"`, selects the source plus the filled cells, requests focus and flashes the target.

## History

`grid-history-feature.ts` keeps `gridHistory: { past, future }`, two lists of batches. `writeCells` calls `recordCellChanges`, which stores only `rowId`, `columnId`, `oldValue` and `newValue` per change, appends the batch to `past`, trims `past` to `gridHistoryLimit` and empties `future`. With a limit of `0` nothing is recorded, and the grid does not handle the undo keys.

`undoCellChanges()` pops the newest batch, inverts it and passes it to `replayCellChanges(changes, "undo")`. Replay looks each row up again by id and emits a change only for cells that still hold the value the change starts from; a row that is gone or a cell changed since is left alone. If nothing in the batch applied, the batch is dropped and the next one is tried, so Ctrl/Cmd+Z never silently does nothing while older steps remain. A batch that applied moves to `future`. `redoCellChanges()` mirrors this.

Replay calls `onCellsChange` directly and does not record, so undo and redo reach the application like any other change, with `info.source` of `"undo"` or `"redo"`.

The grid maps Ctrl/Cmd+Z to undo and Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y to redo. `clearCellHistory()` empties both lists; call it after replacing the data wholesale.

## Flash

After a paste or fill, `flashCells(bounds)` stores the written rectangle in `gridFlash` unless `flashWrittenCells` is `false`. It subscribes to `cellSelection`: on the first selection change it marks the flash as fading, and 600ms later (`GRID_FLASH_FADE_MS`) clears it. Cells get the `gt-flash` and `gt-flash-out` classes from their row's slice.

## Column resizing

Resizing is TanStack's. With `enableColumnResizing`, each header whose column reports `getCanResize()` renders a handle that calls `header.getResizeHandler()` for mouse and touch, stops click propagation, and calls `header.column.resetSize()` on double-click. Widths reach the DOM as CSS variables; see [Architecture](/docs/contributor-architecture/).

## Testing an interaction

Feature behavior is tested without React. `createHarness()` in `src/gigatable/test/harness.ts` builds a table with `constructTable` and applies `onCellsChange` to its own rows:

```ts
const harness = createHarness();
harness.table.selectGridCell("p1", "name");
harness.table.pasteCellText("Ada\nGrace");

expect(harness.cell("p1", "name")).toBe("Ada");
expect(harness.calls[0].info.source).toBe("paste");
```

Add a test there for any change to a feature.
