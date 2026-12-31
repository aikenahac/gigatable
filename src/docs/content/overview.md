---
title: "Overview"
description: "Learn to install and customize Gigatable: a source-installed React data grid on TanStack Table v9 with editors, range selection, Excel-compatible copy/paste, fill, virtualization and undo/redo."
summary: "Learn what Gigatable provides and choose the right path through the docs."
seoTitle: "React Data Grid Documentation | Gigatable"
seoDescription: "Learn to install and customize Gigatable: a source-installed React data grid on TanStack Table v9 with editors, range selection, Excel-compatible copy/paste, fill, virtualization and undo/redo."
section: "start"
sectionTitle: "Start"
keywords:
  [
    "introduction",
    "features",
    "react",
    "spreadsheet",
    "grid",
    "tanstack table v9",
  ]
audience: "consumer"
---

# Overview

Gigatable is an open-source React data grid with Excel-like interactions and TanStack control. It is a spreadsheet interaction layer for TanStack Table v9: editable cells, range selection, keyboard navigation, TSV clipboard support, directional fill, clearing, column resizing, pinned columns, row and column virtualization, and undo/redo, in source code you own.

## Why Gigatable

Most grids force you to choose between a small composable table and a large spreadsheet dependency. Gigatable keeps the TanStack Table model you already know while adding the interactions users expect from Excel.

| Capability  | What You Get                                                             |
| ----------- | ------------------------------------------------------------------------ |
| Selection   | Rectangular ranges, ranges held to one column, or a single cell          |
| Editing     | Text and number editors, custom inline and overlay editors, type-to-edit |
| Clipboard   | Excel-compatible TSV copy, cut and paste with per-column parsing         |
| Fill        | Vertical, horizontal, or two-axis fill handle with previews              |
| History     | Undo/redo for edits, paste, fill, and clearing                           |
| Performance | Virtualized rows and columns; a key press re-renders the rows it touches |
| Ownership   | A CLI copies the TypeScript source directly into your app                |

## The Model

Your component owns the rows. `useGigatable` creates a TanStack table that carries the grid's features, and `<table.Grid />` draws it. Every edit, paste, fill, clear, undo and redo reaches you as one batch of changes through `onCellsChange`, and `applyCellChanges` writes that batch into your array. A column becomes editable by declaring an `editor`.

```tsx
const table = useGigatable({ columns, data, getRowId, onCellsChange });

return (
  <table.AppTable>
    <table.Grid aria-label="People" />
  </table.AppTable>
);
```

## Choose a Path

- Start with [Installation](/docs/installation/) and [Quickstart](/docs/quickstart/) for your first table.
- Upgrading an existing 1.x installation? Follow [Migrating from 1.x](/docs/migrating-from-v1/).
- Read [Columns & Editing](/docs/columns-editing/) to make columns editable and parse their values.
- Use [Clipboard & Paste](/docs/clipboard-paste/) and [Fill Handle](/docs/fill-handle/) for spreadsheet workflows.
- Explore [Theming](/docs/theming/) and [Custom Inputs](/docs/custom-inputs/) when the stock look or the built-in editors are not enough.
- Install and adapt [Optional Cells](/docs/optional-cells/) for selectors, calendars, sliders, badges, progress displays, popovers, and dialogs.
- Keep the [useGigatable reference](/docs/use-gigatable-api/) and the [Grid reference](/docs/gigatable-api/) nearby while wiring options and props.

For deeper implementation guidance, read [how to build an editable TanStack Table grid](/guides/editable-tanstack-table/) or explore [Excel-compatible copy and paste](/features/excel-copy-paste/).

Evaluating packaged alternatives? Use the [React data grid comparison guide](/compare/) for factual, source-linked comparisons with AG Grid, MUI X Data Grid, and Handsontable. TanStack Table is Gigatable's headless foundation rather than a competing rendered grid.

## Design Principles

### Source Installed

`npx gigatable init` copies the grid into your repository. You can inspect, modify, and version the implementation with the rest of your application.

### The Application Owns the Data

The grid never changes `data` and keeps no copy of it. It reports changes; you apply or persist them and pass the new array back. That makes saving, validation and optimistic updates ordinary application code.

### Behaviour Is Table Options

Navigation and copy always work. Paste, clearing, fill and resizing are opt-in table options (`enableCellPaste`, `enableCellClear`, `cellFillMode`, `enableColumnResizing`), and editing is opt-in per column through `editor`.

### TanStack Table Remains the Model

Sorting, filtering, visibility, ordering, pinning and sizing are TanStack Table v9 state and options. Gigatable adds grid features to that table rather than wrapping it.

> [!TIP]
> The [full demo](/demo) is a useful behavior reference. The docs focus on the smallest configuration required for each capability.

## Requirements at a Glance

Gigatable targets React 19.2+, TypeScript, Tailwind CSS v4, TanStack Table v9, and modern browsers. See [Installation](/docs/installation/) for exact setup and installed packages.
