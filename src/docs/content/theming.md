---
title: "Theming"
description: "Style Gigatable with typed theme presets, partial overrides, the --gt-* CSS variables it emits, and the maxHeight prop."
summary: "Use presets, typed overrides, CSS variables, and grid height."
seoTitle: "Theme and Style a React Data Grid | Gigatable"
seoDescription: "Style Gigatable with typed theme presets, partial overrides, the --gt-* CSS variables it emits, and the maxHeight prop."
section: "customization"
sectionTitle: "Customization"
keywords:
  ["theme", "light", "dark", "minimal", "giga", "css variables", "maxHeight"]
audience: "consumer"
---

# Theming

`<table.Grid>` takes a typed `theme` prop. The theme is resolved into CSS custom properties under the `--gt-*` namespace and set as inline styles on the grid's outer element.

## Presets

Four presets are included:

```tsx
import { themes } from "./gigatable";

<table.Grid aria-label="People" theme={themes.light} />;
<table.Grid aria-label="People" theme={themes.dark} />;
<table.Grid aria-label="People" theme={themes.minimal} />;
<table.Grid aria-label="People" theme={themes.giga} />;
```

Without a `theme`, the grid uses `themes.light`. `themes.giga` is the dark cyan preset used by the website's interactive showcases.

## Partial overrides

Pass only the values you want to change. Each group (`header`, `row`, `cell`, …) is merged over `themes.light`, so missing fields fall back to the light preset.

```tsx
<table.Grid
  aria-label="People"
  theme={{
    row: { height: 36 },
    selection: { outline: "#22c55e" },
  }}
/>
```

## Override a preset

Because the fallback is always `themes.light`, spread the preset and the group you change when you start from another preset:

```tsx
<table.Grid
  aria-label="People"
  theme={{
    ...themes.dark,
    header: {
      ...themes.dark.header,
      background: "var(--brand-surface)",
    },
  }}
/>
```

Keep the theme object at module scope or memoize it if you build it from props.

## Theme tokens

`GigatableTheme` has six optional groups. Every field is optional.

| Group       | Fields                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------ |
| `header`    | `background`, `textColor`, `borderColor`, `height`, `fontSize`, `fontFamily`, `fontWeight` |
| `row`       | `height`, `background`, `hoverBackground`                                                  |
| `cell`      | `borderColor`, `fontSize`, `fontFamily`, `fontWeight`, `textColor`, `paddingX`, `paddingY` |
| `selection` | `outline`, `rangeBackground`                                                               |
| `paste`     | `highlightBackground`, `highlightBorderColor`                                              |
| `fill`      | `previewBackground`, `previewTextColor`                                                    |

## Value formats

Colours and font families are strings and are passed through unchanged, so they can reference your own CSS variables:

```tsx
<table.Grid
  aria-label="People"
  theme={{ selection: { outline: "var(--accent)" } }}
/>
```

`height`, `fontSize`, `paddingX` and `paddingY` accept a string or a number; numbers become pixel values. `fontWeight` is converted to a plain string.

> [!NOTE]
> Give `row.height` and `header.height` as a number or a `px` string. The row virtualizer and keyboard paging read them as pixel numbers (falling back to 30 and 40), so `"2rem"` or `"var(--row)"` would desynchronize the drawn rows from the scroll math. The `rowHeight` prop on `<table.Grid>` overrides the number the virtualizer uses.

## Emitted CSS variables

| Variable                       | Theme field                  | Used for                                                  |
| ------------------------------ | ---------------------------- | --------------------------------------------------------- |
| `--gt-header-bg`               | `header.background`          | Header and footer background                              |
| `--gt-header-text-color`       | `header.textColor`           | Header and footer text                                    |
| `--gt-header-border-color`     | `header.borderColor`         | Header and footer borders                                 |
| `--gt-header-height`           | `header.height`              | Height of each header and footer row                      |
| `--gt-header-font-size`        | `header.fontSize`            | Header text size                                          |
| `--gt-header-font-family`      | `header.fontFamily`          | Header font                                               |
| `--gt-header-font-weight`      | `header.fontWeight`          | Header weight                                             |
| `--gt-row-height`              | `row.height`                 | Body row height                                           |
| `--gt-row-bg`                  | `row.background`             | Row, grid and context-menu background                     |
| `--gt-row-hover-bg`            | `row.hoverBackground`        | Layer painted over a hovered row                          |
| `--gt-cell-border-color`       | `cell.borderColor`           | Cell borders and the grid frame                           |
| `--gt-cell-font-size`          | `cell.fontSize`              | Body text size                                            |
| `--gt-cell-font-family`        | `cell.fontFamily`            | Body font                                                 |
| `--gt-cell-font-weight`        | `cell.fontWeight`            | Emitted for your cells and the optional cells kit         |
| `--gt-cell-text-color`         | `cell.textColor`             | Body text                                                 |
| `--gt-cell-padding-x`          | `cell.paddingX`              | Horizontal padding of header and body cells               |
| `--gt-cell-padding-y`          | `cell.paddingY`              | Emitted for your cells; the stock cell centres vertically |
| `--gt-selection-outline`       | `selection.outline`          | Active-cell outline, fill handle, resize handle           |
| `--gt-range-bg`                | `selection.rangeBackground`  | Selected range background                                 |
| `--gt-paste-highlight-bg`      | `paste.highlightBackground`  | Flash on cells just written by a paste or fill            |
| `--gt-paste-highlight-border`  | `paste.highlightBorderColor` | Emitted; the stock grid draws no border on flashed cells  |
| `--gt-fill-preview-bg`         | `fill.previewBackground`     | Cells a fill drag is about to write                       |
| `--gt-fill-preview-text-color` | `fill.previewTextColor`      | Preview text in those cells                               |

Use the variables in your own cell renderers and editors so they follow the theme:

```tsx
<span style={{ color: "var(--gt-cell-text-color)" }}>{label}</span>
```

The grid also writes one `--gt-col-<columnId>-size` variable per column on the `<table>` element. Those drive column widths and are not theme tokens.

## Overriding variables in CSS

The variables are inline styles on the grid element, so a rule on a wrapper or on the grid's own `className` does not replace them. Two approaches work:

- Point a theme field at your design token, as in `outline: "var(--accent)"` above. This is the recommended path.
- Redeclare a variable on a descendant, for example on rows through `getRowClassName`:

```tsx
<table.Grid
  aria-label="People"
  getRowClassName={(row) =>
    row.original.archived ? "row-archived" : undefined
  }
/>
```

```css
.row-archived {
  --gt-row-bg: #f8fafc;
  --gt-cell-text-color: #94a3b8;
}
```

## Grid height

The grid scrolls inside its `maxHeight`, which defaults to `var(--gt-table-height, 90vh)`. Pass the prop, or set the variable on any ancestor:

```tsx
<table.Grid aria-label="People" maxHeight="70vh" />
```

```css
.orders-panel {
  --gt-table-height: 480px;
}
```

`--gt-table-height` is the one variable the theme does not set, so an ancestor can define it.

## Portalled UI

The right-click menu is portalled to `document.body` and carries the resolved variables itself. Overlay editors from the optional cells kit copy the colour and font variables from the edited cell onto their panel. A portalled editor of your own can read them from `props.cellRef.current` with `getComputedStyle`. See [Custom Editors](/docs/custom-inputs/).
