---
title: "Keyboard Shortcuts"
description: "Reference Gigatable keyboard and pointer interactions for selection, navigation, editing, copy/paste, fill, clearing, history and resizing."
summary: "Reference every mouse and keyboard interaction."
seoTitle: "React Data Grid Keyboard Shortcuts | Gigatable"
seoDescription: "Reference Gigatable keyboard and pointer interactions for selection, navigation, editing, copy/paste, fill, clearing, history and resizing."
section: "reference"
sectionTitle: "Reference"
keywords: ["keyboard", "shortcut", "mouse", "command", "control", "navigation"]
audience: "consumer"
---

# Keyboard Shortcuts

Shortcuts act when focus is on a grid cell. Keys typed into an input, into a control inside a cell, or into a dialog or popover opened from the grid belong to that element. Shortcuts that write need their table option, noted in the tables.

## Navigation and Selection

| Input                    | Action                                                      |
| ------------------------ | ----------------------------------------------------------- |
| Arrow keys               | Move the active cell                                        |
| Shift + Arrow            | Extend the range                                            |
| Ctrl/Cmd + Arrow         | Jump to the edge of the grid in that direction              |
| Ctrl/Cmd + Shift + Arrow | Extend the range to the edge                                |
| Tab / Shift + Tab        | Next / previous cell, continuing on the next / previous row |
| Home / End               | First / last cell of the row                                |
| Ctrl/Cmd + Home / End    | First / last cell of the grid                               |
| PageUp / PageDown        | Move one page of rows                                       |
| Ctrl/Cmd + A             | Select everything                                           |
| Escape                   | Collapse a range onto the active cell                       |

Ranges follow `gridSelectionMode`: in `"column"` mode they stay in one column, and in `"cell"` mode Shift does not extend.

## Starting an Edit

These apply to a cell whose column has an `editor`.

| Input                  | Action                                                         |
| ---------------------- | -------------------------------------------------------------- |
| Enter or F2            | Edit the active cell                                           |
| Any printable key      | Edit, starting with that character (inline editors by default) |
| Alt/Option + ArrowDown | Open the cell's picker (overlay editors)                       |

## While Editing

The built-in editors, and custom editors that use `handleEditorKeyDown`, handle:

| Input             | Action                                      |
| ----------------- | ------------------------------------------- |
| Enter             | Commit and move down                        |
| Shift + Enter     | Commit and move up                          |
| Tab / Shift + Tab | Commit and move to the next / previous cell |
| Escape            | Cancel the edit                             |

Clicking away from a built-in editor commits its value. With `autoEditOnNavigate`, a commit that moves also opens the editor of the cell it lands on.

## Clipboard, Clearing and History

| Input                                 | Action                             | Needs                                   |
| ------------------------------------- | ---------------------------------- | --------------------------------------- |
| Ctrl/Cmd + C                          | Copy the selected rectangle as TSV | —                                       |
| Ctrl/Cmd + X                          | Copy, then clear the selection     | `enableCellClear` to clear              |
| Ctrl/Cmd + V                          | Paste at the selection             | `enableCellPaste`                       |
| Delete / Backspace                    | Clear the selection                | `enableCellClear`                       |
| Ctrl/Cmd + Z                          | Undo                               | `gridHistoryLimit` above 0 (default 30) |
| Ctrl/Cmd + Shift + Z, or Ctrl/Cmd + Y | Redo                               | `gridHistoryLimit` above 0              |

## Pointer Gestures

| Input                                 | Action                                                           |
| ------------------------------------- | ---------------------------------------------------------------- |
| Click                                 | Select a cell                                                    |
| Drag                                  | Extend the range                                                 |
| Shift + click                         | Extend the range from the anchor                                 |
| Double-click                          | Edit the cell                                                    |
| Alt/Option + click                    | Edit the cell                                                    |
| Alt/Option + drag over a cell's text  | Edit with the dragged part of the text selected (inline editors) |
| Right-click                           | Open the Copy / Paste menu                                       |
| Drag the square at the range's corner | Fill (`cellFillMode`)                                            |
| Drag a header's right edge            | Resize the column (`enableColumnResizing`)                       |
| Double-click a header's right edge    | Reset the column's width                                         |

Dragging a selection or the fill handle near the edge of the grid scrolls it.

## Context Menu

| Input               | Action                  |
| ------------------- | ----------------------- |
| ArrowDown / ArrowUp | Move between menu items |
| Escape or Tab       | Close the menu          |

## Platform Notes

Use Command on macOS and Control on Windows or Linux. Option on macOS maps to Alt on other platforms.
