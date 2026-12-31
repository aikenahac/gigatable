---
title: "Column Resizing"
description: "Enable draggable TanStack column resizing in Gigatable, reset widths, understand column stretching and persist column-sizing state."
summary: "Enable resizing and persist TanStack column sizing state."
seoTitle: "Resizable React Data Grid Columns | Gigatable"
seoDescription: "Enable draggable TanStack column resizing in Gigatable, reset widths, understand column stretching and persist column-sizing state."
section: "guides"
sectionTitle: "Guides"
keywords: ["resize", "width", "columnSizing", "persist", "stretchColumns"]
audience: "consumer"
---

# Column Resizing

Gigatable renders resize handles on top of TanStack Table’s column sizing state.

## Enable Resizing

Resizing is a table option. There is nothing to set on the grid component.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  enableColumnResizing: true,
  columnResizeMode: "onChange",
});

return (
  <table.AppTable>
    <table.Grid aria-label="Orders" />
  </table.AppTable>
);
```

`enableColumnResizing` shows a handle on the right edge of every resizable header. `columnResizeMode: "onChange"` makes the column follow the pointer during the drag.

## Interaction

- Drag a header's right edge to resize.
- Double-click the edge to reset the column to its definition `size`.
- Touch dragging uses TanStack’s touch handler.
- Columns with `enableResizing: false` do not render a handle.

Set `size`, `minSize` and `maxSize` on the column definition to give a column its starting width and limits:

```tsx
const columns: GigatableColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID", size: 96, enableResizing: false },
  {
    accessorKey: "name",
    header: "Name",
    size: 200,
    minSize: 120,
    maxSize: 480,
  },
];
```

## Resizing and Stretched Columns

By default (`stretchColumns` on `<table.Grid />`), columns narrower than the grid grow proportionally to fill it. That stops as soon as any width is set in the sizing state, whether by a drag or by widths you restore: from then on every column is drawn at exactly its size, so the dragged edge follows the pointer.

To return to the stretched layout, clear the sizing state:

```tsx
<button type="button" onClick={() => table.resetColumnSizing(true)}>
  Reset widths
</button>
```

Pass `stretchColumns={false}` to always draw columns at their defined sizes.

## Persist Widths

Start from saved widths with `initialState`, and save changes from a small component that subscribes to the sizing state on its own:

```tsx
import { useEffect } from "react";
import { useSelector } from "@tanstack/react-store";
import type { GigatableTable } from "./gigatable";

const STORAGE_KEY = "orders-column-sizing";

function PersistColumnSizing({ table }: { table: GigatableTable<Row> }) {
  const columnSizing = useSelector(table.atoms.columnSizing);
  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(columnSizing));
  }, [columnSizing]);
  return null;
}
```

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  enableColumnResizing: true,
  columnResizeMode: "onChange",
  initialState: { columnSizing: savedSizing },
});

return (
  <>
    <PersistColumnSizing table={table} />
    <table.AppTable>
      <table.Grid aria-label="Orders" />
    </table.AppTable>
  </>
);
```

`savedSizing` is a `ColumnSizingState` (`Record<string, number>`) from `@tanstack/react-table`. Validate what you read from storage: keep only numeric widths for column ids that still exist in the current schema.

This shape matters for performance. Only `PersistColumnSizing`, which renders nothing, re-renders during a drag. Controlling the state instead (`state: { columnSizing }` with `onColumnSizingChange`) re-renders the component that owns it on every pointer move.

## Resize Modes

`"onChange"` updates widths during the drag and gives immediate feedback. `"onEnd"` applies the new width when the pointer is released.

Live resizing is cheap: column widths and pinned offsets are CSS variables on the `<table>`, so a drag re-renders no body row. See [Virtualization & Performance](/docs/virtualization-performance/).
