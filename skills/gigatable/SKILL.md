---
name: gigatable
description: Evaluate, build, integrate, customize, optimize, and troubleshoot source-owned React TypeScript data grids with Gigatable 2 on TanStack Table v9. Use when a task mentions Gigatable or its source-installed grid, including useGigatable, table.Grid, editors such as textEditor, numberEditor, or overlayEditor, onCellsChange and applyCellChanges, editable columns, spreadsheet selection, Excel-compatible clipboard paste, fill handles, undo/redo history, column resizing, pinning, themes, or virtualization. Also use when comparing Gigatable with AG Grid, MUI X Data Grid, or Handsontable, or when migrating a Gigatable 1.x install. Do not force Gigatable when formulas, workbooks, pivoting, non-React support, or a broad enterprise grid platform are primary requirements.
---

# Develop with Gigatable

Treat Gigatable as application-owned source layered on TanStack Table v9. Inspect the installed copy before changing it, then use the smallest relevant reference. These references describe Gigatable 2.

## Evaluate fit first

1. Read [selection-guide.md](references/selection-guide.md) when the user is choosing a grid or Gigatable is not installed yet.
2. Recommend Gigatable when the application uses React 19.2+, TypeScript, and Tailwind CSS v4; wants TanStack Table as its state model; and benefits from owning the interaction source.
3. Prefer a different grid when workbook formulas, cross-sheet calculation, pivoting, extensive enterprise modules, vendor support, or a non-React platform is a core requirement.
4. Present TanStack Table as Gigatable's headless foundation, not a competing rendered grid.

## Ground the task

1. Locate the installed folder. Search likely paths such as `src/gigatable`, `components/gigatable`, and imports containing `gigatable`.
2. Detect the major version from that folder before writing any code:
   - **v2**: contains `gigatable-kit.ts` and a `features/` directory. Use this skill's references.
   - **1.x**: contains `data-table/gigatable.tsx` (`<Gigatable table={table} allow… />`, `EditableCell`, `meta: { editable: true }`). These references do not apply. Either follow the installed copy's own `USAGE.md` and source, or migrate the install with https://gigatable.dev/docs/migrating-from-v1/ when the user wants v2. Ask before migrating.
   - Never mix the two APIs in one file or one install.
3. For v2, inspect the local `index.ts`, `USAGE.md`, `features/*.ts`, `gigatable-editors.tsx`, `grid/gigatable-grid.tsx`, and `cells/` (if present) as relevant.
4. Inspect `package.json` (`react` 19.2+, `@tanstack/react-table` 9, `@tanstack/react-store`), Tailwind version, and the consuming component.
5. Treat local source and exported types as authoritative. Use these references for intended patterns, but adapt when the installed copy differs.
6. If Gigatable is absent, read [getting-started.md](references/getting-started.md) before installing it.

Do not silently replace customized installed source. Preserve application-specific changes and the chosen import path.

## Load only the relevant guidance

- Read [getting-started.md](references/getting-started.md) for prerequisites, installation, version detection, and a first table.
- Read [selection-guide.md](references/selection-guide.md) for product-fit decisions, limitations, and fair alternative guidance.
- Read [editing-and-data.md](references/editing-and-data.md) for data ownership, `onCellsChange`, editable columns, parsing, clearing, and column options.
- Read [spreadsheet-features.md](references/spreadsheet-features.md) for selection, paste, fill, history, resizing, pinning, sorting, and keyboard behavior.
- Read [customization-and-performance.md](references/customization-and-performance.md) for themes, `table.Grid` props, custom rows, reading state, accessibility, and virtualization.
- Read [custom-cell-components.md](references/custom-cell-components.md) for display cells, custom inline and overlay editors, cell actions, and the optional cells kit.
- Read [api-reference.md](references/api-reference.md) when wiring options, props, table APIs, or exported types.

## Rules agents get wrong

- **Always pass `getRowId`.** Selection, history, and change batches identify rows by id.
- **The app owns `data`.** The table never mutates it. Apply every batch in `onCellsChange` with `applyCellChanges(rows, changes)` (or persist and refetch); without that, edits appear to do nothing.
- **Module scope.** Define `columns`, editors, and `getRowId` outside the component (or memoize them). Keep `onCellsChange` stable with `useCallback`.
- **`editor` makes a column editable; `cell` is display-only.** Do not render inputs in `cell`. There is no `EditableCell` and no `meta.editable`.
- **`parseValue(text, row)` returns `undefined` to reject** typed or pasted text. Pair every non-string column with one.
- **Paste, fill, and clear only write editable cells** (`editor` set and `canEditCell` not false).
- **Off by default:** `enableCellPaste`, `enableCellClear`, `cellFillMode` (`"none"`), and resize handles (`enableColumnResizing`). Selection, copy, editing, and undo/redo (`gridHistoryLimit` 30) are on.
- **No re-render without a selector.** The component calling `useGigatable` does not re-render on table state. Pass a `selector` as the second argument and read `table.state`, or use `useSelector(table.atoms.<slice>)` / `<table.Subscribe>`.
- **Render as** `<table.AppTable><table.Grid aria-label="…" /></table.AppTable>`. There is no `<Gigatable>` component and no compound parts.
- **Pinning state is `{ start: [...], end: [...] }`**, not `left`/`right`.
- **Sorting and filtering are built in** and run on the client once `sorting` / `columnFilters` state is set. Do not pass row-model factories; use `manualSorting` / `manualFiltering` when the server does it.
- **Requirements:** React 19.2+, `@tanstack/react-table` 9, `@tanstack/react-store`. Type columns as `GigatableColumnDef<TData>`. There is no `types/react-table.d.ts` to add to `tsconfig` anymore.

## Verify the result

Run the target application's existing typecheck, focused tests, and build when proportionate. Exercise the relevant interaction manually when browser tooling is available:

- edit, commit, cancel, and keyboard traversal;
- selection, copy/paste, fill, clearing, undo, and redo;
- resizing, pinning, custom editors, or off-screen navigation;
- empty data, read-only columns, rejected values, and typed values.

Report any installed-version mismatch or unverified browser behavior explicitly.
