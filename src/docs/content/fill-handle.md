---
title: "Fill Handle"
description: "Add a vertical, horizontal or two-axis fill handle to a React data grid with cellFillMode, control eligible columns and customize fill previews."
summary: "Copy a value down, up, or sideways with the fill handle."
seoTitle: "React Data Grid Fill Handle | Gigatable"
seoDescription: "Add a vertical, horizontal or two-axis fill handle to a React data grid with cellFillMode, control eligible columns and customize fill previews."
section: "guides"
sectionTitle: "Guides"
keywords: ["fill", "drag", "horizontal", "vertical", "preview", "cellFillMode"]
audience: "consumer"
---

# Fill Handle

The fill handle is the small square at the corner of the selection. Dragging it copies a value into editable cells while previewing the result.

## Enable Fill

`cellFillMode` shows the handle and sets the directions it drags in. The default is `"none"`.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  cellFillMode: "vertical",
});
```

| Mode           | Drag                                               |
| -------------- | -------------------------------------------------- |
| `"none"`       | No handle                                          |
| `"vertical"`   | Up or down the column                              |
| `"horizontal"` | Left or right along the row                        |
| `"both"`       | Either; the first cell crossed locks the direction |

The fill arrives in `onCellsChange` as one batch with `info.source === "fill"`. There is no separate fill handler to wire.

## What Gets Filled

The handle sits at the bottom of the selection, in the active cell's column, and a fill copies one value:

- **Down:** the value of the selection's top row in that column is written to every row below it, through the row under the pointer. With a multi-row selection that includes the rest of the selection.
- **Up:** the value of the selection's bottom row is written to the rows from the pointer up to that row.
- **Sideways:** the value of the cell holding the handle is written along its row, to the columns between it and the pointer.

A vertical drag follows the row under the pointer whichever column it is over, so the pointer does not have to stay inside the column. Dragging near the edge of the grid scrolls it.

When the pointer is released, the source and everything the fill covered are selected, and the written cells are briefly tinted (`flashWrittenCells: false` turns that off).

## Column Eligibility

Columns with an `editor` take part by default. Opt a column out with:

```tsx
{
  accessorKey: "score",
  header: "Score",
  editor: numberEditor(),
  enableCellFill: false,
}
```

The handle does not appear on a column that cannot be filled, or on a cell that `canEditCell` rejects. A horizontal fill skips read-only and opted-out columns, and every fill skips cells that `canEditCell` rejects.

The filled value is the source cell's stored value, written as it is. It does not pass through `parseValue`, so a horizontal fill across columns of different types writes the same value into each; restrict such grids to `"vertical"` or opt columns out.

## Preview Formatting

While dragging, the cells about to be written show the value as plain text. Format that text without changing stored data:

```tsx
{
  accessorKey: "score",
  header: "Score",
  editor: numberEditor(),
  formatFillPreview: (value) => `${Number(value).toFixed(1)}%`,
}
```

## History and Cancellation

A completed fill is one undo step. Releasing the pointer where the drag started, or over cells that already hold the value, writes nothing and does not call `onCellsChange`.
