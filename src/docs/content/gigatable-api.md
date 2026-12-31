---
title: "Grid API"
description: "Reference for table.AppTable, every table.Grid prop and default, custom row components with GigatableRowComponentProps, and table.Subscribe."
summary: "Reference table.AppTable, table.Grid props, row components, and table.Subscribe."
seoTitle: "Gigatable Grid Component API | React Data Grid Docs"
seoDescription: "Reference for table.AppTable, every table.Grid prop and default, custom row components with GigatableRowComponentProps, and table.Subscribe."
section: "reference"
sectionTitle: "Reference"
keywords:
  ["props", "component", "api", "Grid", "AppTable", "rowComponent", "maxHeight"]
audience: "consumer"
---

# Grid API

The table returned by `useGigatable` carries its own components. `<table.AppTable>` provides the table to everything inside it and `<table.Grid />` draws the grid. Behaviour such as selection mode, paste, fill and history is configured through [`useGigatable` options](/docs/use-gigatable-api/), not through props.

```tsx
const table = useGigatable({ columns, data, getRowId, onCellsChange });

return (
  <table.AppTable>
    <table.Grid aria-label="People" maxHeight="70vh" />
  </table.AppTable>
);
```

Coming from 1.x, where `<Gigatable table={table} allow… />` took feature flags? See [Migrating from v1](/docs/migrating-from-v1/).

## `<table.AppTable>`

Provides the table through context. `<table.Grid>` must be rendered inside it; other components inside it can read the table with `useGigatableContext()`.

| Prop       | Type                                                              | Description                                                         |
| ---------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| `children` | `ReactNode`, or `(state: TSelected) => ReactNode` with `selector` | Content, including `<table.Grid />`                                 |
| `selector` | `(state: TableState) => TSelected`                                | Optional. Subscribes to table state and makes `children` a function |

`AppTable` comes from TanStack Table's `createTableHook`. Without a `selector` it subscribes to nothing.

## `<table.Grid>` Props

`GigatableGridProps<TData>`. Every prop is optional.

| Prop                | Type                                                     | Default                        | Description                                                      |
| ------------------- | -------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------- |
| `theme`             | `GigatableTheme`                                         | `themes.light`                 | Colours, sizes and fonts. See [Theming](/docs/theming/)          |
| `maxHeight`         | `string`                                                 | `var(--gt-table-height, 90vh)` | Any CSS length. The height the grid scrolls within               |
| `rowHeight`         | `number`                                                 | theme row height               | Fixed row height in px used by the row virtualizer               |
| `aria-label`        | `string`                                                 | —                              | Accessible name of the `role="grid"` table                       |
| `className`         | `string`                                                 | —                              | Classes for the grid's outer element                             |
| `ref`               | `React.Ref<HTMLDivElement>`                              | —                              | Receives the scroll container                                    |
| `showFooter`        | `boolean`                                                | `false`                        | Sticky `<tfoot>` rendered from the columns' `footer` definitions |
| `virtualizeColumns` | `boolean`                                                | `true`                         | Render only the unpinned columns in view                         |
| `stretchColumns`    | `boolean`                                                | `true`                         | Grow columns to fill the grid until one is sized by hand         |
| `rowComponent`      | `React.ComponentType<GigatableRowComponentProps<TData>>` | —                              | Replaces the body `<tr>`                                         |
| `getRowClassName`   | `(row: GigatableRow<TData>) => string \| undefined`      | —                              | Extra classes per body row                                       |
| `onClipboardError`  | `(error: unknown) => void`                               | —                              | The context menu's Paste could not read the clipboard            |

### Sizing

- `maxHeight` is a maximum: a grid with few rows is shorter. The default reads the `--gt-table-height` CSS variable from any ancestor and falls back to `90vh`.
- `rowHeight` must match what is drawn. It defaults to the theme's `row.height` parsed as pixels (30 when it cannot be parsed).
- `stretchColumns` only applies while the columns are narrower than the scroll area and none has been resized by the user.

### Column virtualization

`virtualizeColumns` renders start-pinned columns, the centre columns in view, and end-pinned columns. Turn it off for grids with few columns when every cell must be in the DOM, for example for find-in-page or end-to-end tests that reach a cell without scrolling. It is ignored when the header has column groups: grouped headers always render every column.

### Footer

`showFooter` renders one sticky footer row per footer group using each column's `footer` renderer. Footer cells share the header's background, border and text colour.

```tsx
const columns: GigatableColumnDef<Order>[] = [
  {
    accessorKey: "total",
    header: "Total",
    editor: numberEditor(),
    footer: ({ table }) =>
      table
        .getRowModel()
        .rows.reduce((sum, row) => sum + (row.original.total ?? 0), 0),
  },
];

<table.Grid aria-label="Orders" showFooter />;
```

### Row classes

`getRowClassName` runs for each rendered row. Use it for row-level state and for CSS variable overrides scoped to a row.

```tsx
<table.Grid
  aria-label="Orders"
  getRowClassName={(row) => (row.original.archived ? "opacity-60" : undefined)}
/>
```

## `rowComponent`

A custom row component receives `GigatableRowComponentProps<TData>` and must render a `<tr>` that spreads `rowProps` and contains `children`.

```ts
interface GigatableRowComponentProps<TData> {
  row: GigatableRow<TData>;
  rowProps: React.HTMLAttributes<HTMLTableRowElement> & {
    "data-row-id": string;
    "aria-rowindex": number;
  };
  children: React.ReactNode;
}
```

```tsx
import type { GigatableRowComponentProps } from "./gigatable";

function OrderRow({
  row,
  rowProps,
  children,
}: GigatableRowComponentProps<Order>) {
  return (
    <tr {...rowProps} data-archived={row.original.archived || undefined}>
      {children}
    </tr>
  );
}

<table.Grid aria-label="Orders" rowComponent={OrderRow} />;
```

`rowProps` carries the row's role, classes, height and ids; the grid finds rows through them, so do not drop or override them. `children` are the row's cells. Add your own attributes and handlers next to the spread, for example drag-and-drop targets for row reordering. Define the component at module scope so its identity is stable.

## `table.Subscribe`

The component that calls `useGigatable` does not re-render on table state changes unless it passes a `selector`. `table.Subscribe` re-renders only its children when the selected state changes, which keeps toolbars and status bars cheap.

```tsx
<table.Subscribe
  selector={(state) => ({
    canUndo: state.gridHistory.past.length > 0,
    canRedo: state.gridHistory.future.length > 0,
  })}
>
  {({ canUndo, canRedo }) => (
    <>
      <button disabled={!canUndo} onClick={() => table.undoCellChanges()}>
        Undo
      </button>
      <button disabled={!canRedo} onClick={() => table.redoCellChanges()}>
        Redo
      </button>
    </>
  )}
</table.Subscribe>
```

Pass `source` to subscribe to one slice instead of the whole store:

```tsx
<table.Subscribe source={table.atoms.sorting}>
  {(sorting) => <span>{sorting.length} sorted columns</span>}
</table.Subscribe>
```

`Subscribe` is part of TanStack Table's React adapter. See [Hooks & Helpers](/docs/hooks-context-api/) for the `useSelector` equivalent.

## Rendered Structure

For styling and tests, the grid renders:

- an outer `div.gt-grid` carrying the theme variables and your `className`,
- a scroll container `div.gt-scroll` (the element `ref` receives),
- a `table[role="grid"]` with a sticky `<thead>`, a virtualized `<tbody>` and the optional sticky `<tfoot>`,
- body rows `tr.gt-row[data-row-id]` and cells `td.gt-cell[data-row-id][data-column-id]`; the active cell has `data-active` and an edited cell `data-editing`.

Header cells take extra attributes and classes from the column's `meta.headerProps` and `meta.headerClassName`. See [Column Options](/docs/column-metadata/).
