---
title: "Virtualization & Performance"
description: "Understand Gigatable row and column virtualization, store-based row subscriptions, CSS-variable column sizing and the rules that keep large React data grids fast."
summary: "Understand how the grid renders and keep large grids fast."
seoTitle: "Virtualized React Data Grid Performance | Gigatable"
seoDescription: "Understand Gigatable row and column virtualization, store-based row subscriptions, CSS-variable column sizing and the rules that keep large React data grids fast."
section: "guides"
sectionTitle: "Guides"
keywords:
  [
    "virtualization",
    "performance",
    "large data",
    "virtualizeColumns",
    "rowHeight",
    "maxHeight",
  ]
audience: "consumer"
---

# Virtualization & Performance

The grid virtualizes rows and columns with TanStack Virtual, and it keeps interaction state out of React state so that a key press re-renders the two or three rows it touches.

## What Is Virtualized

- **Rows.** Only the rows in view plus an overscan of 5 on each side are mounted. Spacer rows stand in for the rest.
- **Unpinned columns.** Only the columns in view plus an overscan of 3 are mounted. Pinned columns always render.
- **The active cell.** Its row and column stay mounted however far they scroll away, so it keeps DOM focus and keyboard events keep arriving.

The header and optional footer are sticky inside the same scroll container.

## Sizing Props

These are props of `<table.Grid />`:

| Prop                | Default                        | Purpose                                                  |
| ------------------- | ------------------------------ | -------------------------------------------------------- |
| `maxHeight`         | `var(--gt-table-height, 90vh)` | Height the grid scrolls within; any CSS length           |
| `rowHeight`         | the theme's row height         | Fixed row height in px                                   |
| `virtualizeColumns` | `true`                         | Render only the unpinned columns in view                 |
| `stretchColumns`    | `true`                         | Grow columns to fill the grid until one is sized by hand |

```tsx
<table.AppTable>
  <table.Grid aria-label="Orders" maxHeight="560px" rowHeight={36} />
</table.AppTable>
```

### Height

The grid scrolls inside `maxHeight`. Because the default reads `--gt-table-height`, a wrapper can also set the height from CSS:

```tsx
<div style={{ "--gt-table-height": "560px" } as React.CSSProperties}>
  <table.AppTable>
    <table.Grid aria-label="Orders" />
  </table.AppTable>
</div>
```

### Row Height

Rows have one fixed height and are never measured. It comes from the theme (`row.height`, 30px in the light preset) unless you pass `rowHeight`. Keep cell content within that height; the grid does not support variable-height rows.

### Column Virtualization

Leave `virtualizeColumns` on for wide grids. Turn it off for grids with few columns when every cell should be in the DOM, for example for find-in-page or end-to-end tests that reach a cell without scrolling. It is ignored when the header has column groups: grouped headers span columns, so every column renders.

### Stretching

With `stretchColumns`, columns narrower than the scroll area grow by the same factor to fill it. Stretching stops once any column width is set in the sizing state; see [Column Resizing](/docs/column-resizing/).

## How the Grid Stays Fast

- **Interaction state lives in the table's store.** Selection, editing and fill state are atoms of the TanStack table, not React state at the root. Each row subscribes to a derived slice of them, reduced to a few primitives and compared shallowly, so a selection change re-renders only the rows whose slice changed.
- **Column widths are CSS variables.** Widths and pinned offsets are written as custom properties on the `<table>`. A resize drag updates the variables that changed and re-renders no body row.
- **Rows and cells are memoized with explicit comparators.** An edit builds a new row model, but only the edited cell sees a different value and re-renders.
- **Index maps replace searches.** Row id and column id to display index are memoized maps on the table, so finding a cell's position is a lookup.
- **History stores change batches.** Undo keeps ids and values, not snapshots of the data.
- **Pointer drags follow animation frames.** A selection or fill drag updates once per frame however fast mouse events arrive, and the fill handle is toggled on existing cells rather than inserted and removed.
- **The application owns the data.** There is no hidden copy, and a paste does not clone every row: `applyCellChanges` copies only the rows that changed.

## Performance Rules

1. Keep `columns`, editors and `getRowId` at module scope or memoized. Cells compare their column definition by identity.
2. Keep `onCellsChange` stable with `useCallback`, and update data with `applyCellChanges`, which preserves the identity of untouched rows.
3. Do not return selection state from the `selector` argument of `useGigatable` in a large component. Read it where it is drawn with `useSelector(table.atoms.cellSelection)`.
4. Keep cell renderers cheap and free of per-cell subscriptions. Editors mount only while a cell is edited, so heavy pickers cost nothing until then.
5. Leave `virtualizeColumns` on for wide grids.

```tsx
// Module scope: stable identities.
const columns: GigatableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", editor: textEditor() },
];
const getRowId = (row: Row) => row.id;

function Orders({ initialRows }: { initialRows: Row[] }) {
  const [data, setData] = useState(initialRows);
  const onCellsChange = useCallback((changes: CellChange<Row>[]) => {
    setData((rows) => applyCellChanges(rows, changes));
  }, []);

  const table = useGigatable({ columns, data, getRowId, onCellsChange });
  // ...
}
```

## What Re-Renders the Calling Component

`useGigatable(options, selector?)` does not re-render its caller on table state changes unless you pass a `selector`. What the selector returns is `table.state`, and the component re-renders when that value changes.

```tsx
const table = useGigatable(options, (state) => ({
  canUndo: state.gridHistory.past.length > 0,
  canRedo: state.gridHistory.future.length > 0,
}));
```

Selecting two booleans re-renders the toolbar when they flip. Selecting `state.cellSelection` would re-render it on every arrow key.

## Server-Side Data

Client sorting and filtering are built in and run once `sorting` or `columnFilters` state is set. With very large or remote datasets, pass `manualSorting` and `manualFiltering` and hand the grid rows the server already sorted and filtered. Row ids from `getRowId` keep selection and history attached to the right rows across refetches.

## Measured Results

These are measurements on this repository's Biobank demo, not guarantees: a production build in headless Chrome with 300 columns, in milliseconds per interaction step, comparing Gigatable 1.x with 2.0. Your columns, cell renderers and hardware will give different numbers.

| 1,000 rows          | 1.x | 2.0 |
| ------------------- | --- | --- |
| Arrow key           | 5.9 | 2.0 |
| Shift+Arrow         | 7.8 | 2.6 |
| Drag-select step    | 17  | 1.7 |
| Paste 200 × 3 cells | 104 | 20  |

| 100,000 rows              | 1.x    | 2.0    |
| ------------------------- | ------ | ------ |
| Writing one cell          | 2,430  | 38     |
| Jump to the last row      | 794    | 5      |
| JS heap after a few edits | 2.7 GB | 148 MB |

The [full demo](/demo) shows live timings for your own browser and device.
