# Customization and Performance

## Theme the grid

Pass a preset or a partial typed override to `<table.Grid>`:

```tsx
import { themes } from "./gigatable";

<table.Grid aria-label="Orders" theme={themes.dark} />;

<table.Grid
  aria-label="Orders"
  theme={{
    row: { height: "36px" },
    selection: { outline: "#2563eb" },
  }}
/>;
```

Presets are `themes.light`, `themes.dark`, `themes.minimal`, and `themes.giga`. Omitted tokens fall back to the light preset, so to restyle another preset spread it first: `{ ...themes.dark, selection: { ...themes.dark.selection, outline: "#7c3aed" } }`.

Theme groups are `header`, `row`, `cell`, `selection`, `paste`, and `fill`. A theme resolves to `--gt-*` CSS variables on the grid, so plain CSS on a containing element can override any of them. Keep the theme object at module scope or memoized.

## Size and shape the grid

| Prop                | Default                        | Purpose                                                  |
| ------------------- | ------------------------------ | -------------------------------------------------------- |
| `maxHeight`         | `var(--gt-table-height, 90vh)` | Height the grid scrolls within (any CSS length)          |
| `rowHeight`         | theme row height               | Fixed row height in px                                   |
| `stretchColumns`    | `true`                         | Grow columns to fill the grid until one is sized by hand |
| `virtualizeColumns` | `true`                         | Render only unpinned columns in view                     |
| `showFooter`        | `false`                        | Sticky footer from the columns' `footer` definitions     |
| `className`, `ref`  | —                              | Outer element classes; ref to the scroll container       |

Set `--gt-table-height` on a wrapper to control the default height without a prop. Column widths come from each column's `size`.

## Customize rows, headers, and footers

There are no compound parts and no custom body. Customize through:

- column `header`, `cell`, and `footer` renderers (standard TanStack);
- column `meta.headerProps` / `meta.headerClassName` and `getCellClassName`;
- `<table.Grid getRowClassName={(row) => …} />`;
- `<table.Grid rowComponent={Row} />` to wrap each body `<tr>`, for example for drag-and-drop reordering.

```tsx
import type { GigatableRowComponentProps } from "./gigatable";

function Row({ row, rowProps, children }: GigatableRowComponentProps<Order>) {
  return (
    <tr {...rowProps} data-archived={row.original.archived || undefined}>
      {children}
    </tr>
  );
}
```

A custom row must spread `rowProps` on the `<tr>` and render `children` unchanged. Define it at module scope. Empty and loading states are rendered by the application around the grid.

## Read table state without re-rendering everything

The component that calls `useGigatable` does not re-render on table state changes. Choose the narrowest of:

```tsx
// 1. A selector: the calling component re-renders only when the selected value changes.
const table = useGigatable(options, (state) => ({
  canUndo: state.gridHistory.past.length > 0,
  columnVisibility: state.columnVisibility,
}));
table.state.canUndo;

// 2. A small child that subscribes to one slice.
import { useSelector } from "@tanstack/react-store";

function SavedWidths({ table }: { table: GigatableTable<Order> }) {
  const columnSizing = useSelector(table.atoms.columnSizing);
  // …persist columnSizing in an effect
  return null;
}
```

`<table.Subscribe>` is the render-prop equivalent. `useGigatableContext()` returns the table inside `<table.AppTable>`. Do not select selection or editing state in a large component; it changes on every key press.

## Keep large tables fast

1. Keep `columns`, editors, `getRowId`, themes, and `rowComponent` at module scope or memoized.
2. Keep `onCellsChange` stable and update data with `applyCellChanges`, which preserves the identity of untouched rows.
3. Keep `cell` renderers cheap, with no per-cell store subscriptions; memoize domain-heavy displays.
4. Do editing work in editors, which mount only while a cell is edited.
5. Leave `virtualizeColumns` on for wide grids. Turn it off only for grids with few columns when every cell must be in the DOM (find-in-page, end-to-end tests).
6. Do not rebuild the whole `data` array with new row objects on each change; that re-renders every visible row.

Rows are always virtualized. Row height is fixed (`rowHeight` or the theme's), so do not build cells whose height varies.

Why this holds: selection, editing, and fill state live in the table's store and rows subscribe to a derived slice, so a key press re-renders only the rows it touches; column widths are CSS variables, so a resize drag re-renders no body row; history stores change batches, not data snapshots. Do not claim Gigatable is faster than another grid without a benchmark of the user's workload.

## Preserve accessibility

- Always give `<table.Grid>` an `aria-label`.
- Give custom editors accessible names and visible focus.
- Use `handleEditorKeyDown` in custom editors instead of swallowing Enter, Tab, and Escape.
- Interactive controls inside a display cell must be real buttons or links with names.
- Verify keyboard access across selected, editing, read-only, pinned, and off-screen cells.
