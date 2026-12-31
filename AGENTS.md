# AGENTS.md

This file provides guidance to AI agents when working with code in this repository.

## Project Overview

Gigatable is an open-source, source-installed React data grid: an Excel-like interaction layer (cell and range selection, inline and overlay editing, TSV copy/paste, fill handle, clearing, undo/redo, row and column virtualization, pinned and resizable columns) implemented as TanStack Table v9 features plus one grid component.

The library lives in `src/gigatable/` and is version 2. It is distributed as source by the CLI package in `gigatable/` (`npx gigatable init`, `npx gigatable add cells`). The rest of `src/` is the website: landing page, demos, comparison pages and the docs.

Built with:

- React 19.2 with TypeScript 5.9
- TanStack Table v9 (`@tanstack/react-table` 9.3) for table state, with `@tanstack/react-store` for its atoms
- TanStack Virtual (`@tanstack/react-virtual` 3.15) for row and column virtualization
- React Router 7 and Vite 7 for the site, Fumadocs for the docs
- Tailwind CSS v4 for styling
- clsx for conditional class names
- Vitest 4 for tests

`src/gigatable/USAGE.md` is the canonical consumer reference for the v2 API. Read it before changing or documenting public behavior, and update it in the same change.

## Development Commands

```bash
# Start development server
pnpm start
# or
pnpm dev

# Type-check (React Router typegen + tsc --noEmit)
pnpm typecheck

# Run the website and grid tests (Vitest, node environment)
pnpm test

# Run one test file
pnpm exec vitest run src/gigatable/test/clipboard.test.ts

# Build for production (typecheck, build, static export, docs and SEO verification)
pnpm build

# Format code
pnpm format

# CLI package (separate package in gigatable/)
pnpm --dir gigatable test
pnpm --dir gigatable build
pnpm cli:prepare        # sync src/gigatable into gigatable/templates
pnpm cli:deploy         # sync, build and npm publish

# Agent skill
pnpm skills:validate
pnpm skills:generate-installers
pnpm skills:package
pnpm skills:test
pnpm skills:sync-agents

# Discovery / SEO utilities
pnpm verify:ai-discovery
pnpm submit:indexnow
```

`pnpm generate-data` is defined in `package.json` but points at `src/scripts/generate-data.ts`, which does not exist. The demo data in `src/data/strains.json` was produced by `scripts/generateStrainData.js`.

## Project Structure

```
src/
├── gigatable/                        # The library — source of truth for the CLI templates
│   ├── index.ts                      # Public barrel — consumers import from here
│   ├── gigatable-kit.ts              # createTableHook: useGigatable, applyCellChanges, column helper, context
│   ├── gigatable-features.ts         # gigatableFeatures and the Gigatable* type aliases
│   ├── gigatable-editors.tsx         # textEditor, numberEditor, overlayEditor, handleEditorKeyDown, EditorHost
│   ├── gigatable-context-menu.tsx    # Right-click Copy / Paste menu
│   ├── use-gigatable-cell-actions.ts # useGigatableCellActions (edit / write from a display cell)
│   ├── tsv.ts                        # parseTsv, serializeTsv
│   ├── USAGE.md                      # Consumer cheatsheet (copied into user projects by the CLI)
│   ├── features/                     # TanStack Table features — no React, no DOM
│   │   ├── grid-shared.ts            # CellChange, GridEditor, GridEditorProps, …; asGridTable, findGridRow, last
│   │   ├── grid-navigation-feature.ts  # selection mode, active cell, moves, focus intent (gridFocus)
│   │   ├── grid-editing-feature.ts     # edit session, writeCells, onCellsChange, flash (gridEditing, gridFlash)
│   │   ├── grid-clipboard-feature.ts   # copy, paste, clear
│   │   ├── grid-fill-feature.ts        # fill drag (gridFill)
│   │   └── grid-history-feature.ts     # undo/redo batches (gridHistory)
│   ├── grid/                         # The rendered grid
│   │   ├── gigatable-grid.tsx        # <table.Grid />: header/footer, column slots, key/pointer/clipboard handlers
│   │   ├── gigatable-body.tsx        # Virtualized <tbody>, row interaction atom, focus effect
│   │   ├── gigatable-row.tsx         # Memoized row; subscribes to its interaction slice
│   │   ├── gigatable-cell.tsx        # Memoized cell; editor props, fill preview, fill handle
│   │   ├── row-state.ts              # RowInteractionState, computeRowState, createRowInteractionAtom
│   │   ├── grid-hooks.ts             # Virtualizer options, useColumnSizeVars, useGridFocusRequests, usePointerDrag
│   │   ├── grid-dom.ts               # findCell, isEditableElement, pinned styles, GRID_CSS
│   │   └── grid-contexts.tsx         # Table context, cell actions context
│   ├── theme/
│   │   ├── types.ts                  # GigatableTheme
│   │   ├── presets.ts                # themes.light, themes.dark, themes.minimal, themes.giga
│   │   ├── utils.ts                  # resolveTheme() — theme → --gt-* CSS variables
│   │   └── utils.test.ts
│   ├── cells/                        # Optional cells kit (separate CLI template, `npx gigatable add cells`)
│   │   ├── select-cell.tsx, date-cell.tsx, number-cell.tsx, popover-cell.tsx, dialog-cell.tsx   # editors
│   │   ├── badge-cell.tsx, progress-cell.tsx                                                    # displays
│   │   ├── overlay.ts, portal-theme.ts, types.ts, index.ts
│   │   └── cells.test.tsx
│   └── test/                         # Feature tests (not shipped)
│       ├── harness.ts                # React-free table harness
│       └── navigation / editing / clipboard / fill-history / kit .test.ts
├── pages/                            # Landing, demo, comparison and resource pages
│   ├── standard-demo-table.tsx       # Biobank registry demo (uses src/columns.tsx, src/strains.tsx)
│   ├── support-demo-table.tsx        # Support desk demo (uses the cells kit)
│   ├── advanced-demo-table.tsx   # Uses the cells kit
│   └── landing/live-preview.tsx
├── docs/                             # Docs site: content/*.md, docs-manifest.ts, Fumadocs source and plugins
├── site/                             # Routing helpers, SEO metadata, theme, analytics
├── routes/                           # React Router route modules
├── comparisons/                      # Comparison page data
├── data/strains.json                 # Generated demo data
├── columns.tsx                       # Column definitions for the Biobank demo
├── strains.tsx                       # Loads strains.json
├── app.tsx, root.tsx, routes.ts      # App shell and route config
└── styles.css                        # Global styles (Tailwind)

gigatable/                            # npm package — CLI only, no React code
├── src/
│   ├── cli/index.ts                  # Entry point: init, add cells, help
│   ├── commands/init.ts              # Validate, prompt, copy core template, install dependencies
│   ├── commands/add-cells.ts         # Copy the optional cells template into an existing installation
│   └── utils/                        # detect-pm.ts, detect-ts.ts, detect-tw.ts
├── scripts/
│   ├── sync-templates.ts             # src/gigatable → templates/gigatable and templates/cells
│   ├── prepare.ts                    # Sync only
│   └── deploy.ts                     # Sync + build + npm publish
├── templates/                        # Generated, git-ignored
├── package.json
├── tsconfig.json
└── vitest.config.mjs

skills/gigatable/                     # Agent skill: SKILL.md, references/, agents/openai.yaml
scripts/
├── skills/                           # Skill validation, installer generation, packaging
├── install-gigatable-skill.sh/.ps1   # Generated installers
├── export-static.mjs, verify-docs-migration.mjs, verify-seo.mjs   # Run by `pnpm build`
└── generateStrainData.js             # Faker-based data generator
```

## Architecture

### Model

- **The application owns the rows.** `useGigatable` never copies `data`. Every edit, paste, fill, clear, undo and redo arrives as one batch of `CellChange`s through `onCellsChange(changes, info)`; the app applies it, usually with `applyCellChanges(rows, changes)`, and passes the new array back.
- **Behavior is table options and column options**, not component props. They are declared by the features in `features/` and merged into TanStack's types, so `GigatableColumnDef<TData>` accepts `editor`, `parseValue` and the rest with no augmentation file.
- **Interaction state lives in the table's atom store** (`cellSelection`, `gridFocus`, `gridEditing`, `gridFlash`, `gridFill`, `gridHistory`). `useGigatable` passes a select-nothing selector by default, so the calling component does not re-render on table state changes.
- **Rows subscribe to a derived slice.** `grid/row-state.ts` computes a flat `RowInteractionState` per row; `useSelector(..., { compare: shallow })` re-renders only rows whose slice changed.
- **Rows and cells are memoized with explicit comparators.** No React Compiler is assumed. Adding a prop to `GigatableGridRow` or `GigatableGridCell` means adding it to the comparator.
- **Column widths and pinned offsets are CSS variables on the `<table>`** (`useColumnSizeVars`), so a resize drag re-renders no row.
- **Features never touch the DOM.** Focus and scrolling are requested through the `gridFocus` slice (`table.requestGridFocus`) and performed by `useGridFocusRequests`.

The file layout follows TanStack Table's own: one feature per file under `features/`, one component per file under `grid/`. Features are registered in dependency order in `gigatable-features.ts`: navigation (on TanStack's `cellSelectionFeature`), editing, then clipboard, fill and history.

### Public API

Everything consumers import comes from `src/gigatable/index.ts`:

- `useGigatable`, `applyCellChanges`, `createGigatableColumnHelper`, `useGigatableContext`
- `gigatableFeatures`
- `textEditor`, `numberEditor`, `overlayEditor`, `handleEditorKeyDown`, `gridCellInputClassName`
- `useGigatableCellActions`
- `parseTsv`, `serializeTsv`, `isEditableElement`
- `themes`
- Types: `CellChange`, `CellChangeInfo`, `CellChangeSource`, `GridCellWrite`, `RecordedCellChange`, `GridBounds`, `GridMove`, `GridEditor`, `GridEditorProps`, `GridEditStart`, `GridEditTrigger`, `GridTextRange`, `GridSelectionMode`, `GridCellCoordinates`, `GridMoveOptions`, `GridEditingState`, `GridFillMode`, `GridPasteMode`, `GridHistoryState`, `GigatableTable`, `GigatableColumnDef`, `GigatableColumnMeta`, `GigatableRow`, `GigatableCell`, `GigatableColumn`, `GigatableHeader`, `GigatableFeatures`, `GigatableInstance`, `GigatableGridProps`, `GigatableRowComponentProps`, `GigatableCellActions`, `GigatableTheme`

The grid component is not a named export. It is the kit's `Grid` table component: `<table.AppTable><table.Grid /></table.AppTable>`.

### Usage pattern

```tsx
import { useCallback, useState } from "react";
import {
  applyCellChanges,
  numberEditor,
  textEditor,
  themes,
  useGigatable,
  type CellChange,
  type GigatableColumnDef,
} from "./gigatable";

type Person = { id: string; name: string; age: number | null };

// Module scope: column and editor identities must be stable.
const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", size: 200, editor: textEditor() },
  { accessorKey: "age", header: "Age", size: 100, editor: numberEditor() },
];

const getRowId = (row: Person) => row.id;

export function People({ initialRows }: { initialRows: Person[] }) {
  const [data, setData] = useState(initialRows);
  const onCellsChange = useCallback((changes: CellChange<Person>[]) => {
    setData((rows) => applyCellChanges(rows, changes));
  }, []);

  const table = useGigatable({
    columns,
    data,
    getRowId,
    onCellsChange,
    enableCellPaste: true,
    enableCellClear: true,
    cellFillMode: "both",
    enableColumnResizing: true,
    columnResizeMode: "onChange",
  });

  return (
    <table.AppTable>
      <table.Grid aria-label="People" theme={themes.light} maxHeight="70vh" />
    </table.AppTable>
  );
}
```

Always pass `getRowId`: selection, history and change batches identify rows by id.

### `useGigatable(options, selector?)`

Takes TanStack Table v9 options (without `features`) plus the grid options, and returns the table. `selector` picks the state the calling component re-renders on; its result is `table.state`.

| Option                 | Type                                             | Default          | Description                                                                                                         |
| ---------------------- | ------------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `onCellsChange`        | `(changes, info) => void`                        | —                | Receives every write as one batch. `info.source` is `"edit"`, `"paste"`, `"fill"`, `"clear"`, `"undo"` or `"redo"`. |
| `gridSelectionMode`    | `"range" \| "column" \| "cell"`                  | `"range"`        | Rectangles, ranges inside one column, or one cell.                                                                  |
| `enableCellPaste`      | `boolean`                                        | `false`          | Ctrl/Cmd+V and the context menu's Paste write cells.                                                                |
| `enableCellClear`      | `boolean`                                        | `false`          | Delete/Backspace clear the selection; cut also clears.                                                              |
| `cellPasteMode`        | `"column-aware" \| "sequential"`                 | `"column-aware"` | Whether the grid's own copy pastes back into the columns it came from.                                              |
| `cellFillMode`         | `"none" \| "vertical" \| "horizontal" \| "both"` | `"none"`         | Shows the fill handle and sets its directions.                                                                      |
| `gridHistoryLimit`     | `number`                                         | `30`             | Undo depth. `0` turns undo/redo off.                                                                                |
| `autoEditOnNavigate`   | `boolean`                                        | `false`          | An edit committed with Enter/Tab opens the editor of the cell it lands on.                                          |
| `flashWrittenCells`    | `boolean`                                        | `true`           | Tints cells a paste or fill just wrote.                                                                             |
| `enableColumnResizing` | `boolean`                                        | TanStack default | Shows resize handles. Use with `columnResizeMode: "onChange"`.                                                      |

Client sorting and filtering are built into the feature set and run once `sorting` / `columnFilters` state is set; pass `manualSorting` / `manualFiltering` for server-side. Pinning state is v9's `{ start, end }`.

### Column options

| Option                                              | Description                                                                                   |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `editor`                                            | A `GridEditor`. Makes the column editable; paste, fill and clear only write editable columns. |
| `canEditCell(row)`                                  | Per-row editability on top of `editor`.                                                       |
| `parseValue(text, row)`                             | Typed and pasted text → stored value. Return `undefined` to reject.                           |
| `createPasteParser()`                               | Builds one parser per multi-row paste.                                                        |
| `formatCopyValue(value)`                            | Clipboard text for a value.                                                                   |
| `getClearedValue(row)`                              | Value written by Delete/cut. Default `null`.                                                  |
| `enableCellFill`                                    | `false` keeps the column out of fill.                                                         |
| `formatFillPreview(value)`                          | Text shown in cells a fill drag will write.                                                   |
| `getCellClassName({ value, row, rowId, columnId })` | Extra classes for a cell.                                                                     |
| `opensOnNavigate`                                   | With `autoEditOnNavigate`, whether arriving on the column opens its editor.                   |
| `meta.headerProps`, `meta.headerClassName`          | Header cell attributes and classes.                                                           |

`defaultColumn: { editor: textEditor() }` makes every column editable. `cell` stays a plain display renderer; the editor exists only while the cell is edited.

### Table APIs

Navigation: `getActiveCell`, `getActiveCellBounds`, `getIsCellInActiveRange`, `selectGridCell`, `extendCellSelectionTo`, `moveActiveCell`, `moveActiveCellByRows`, `moveActiveCellToEdge`, `collapseCellSelection`, `requestGridFocus`, `releaseGridFocus`, `getGridColumns`, `getGridRowIndexes`, `getGridColumnIndexes`.

Editing: `getEditingCell`, `startCellEditing`, `commitCellEdit`, `finishCellEdit`, `cancelCellEdit`, `tabActiveCell`, `autoEditActiveCell`, `endGridEditStreak`, `writeCells`, `replayCellChanges`, `flashCells`; `cell.getCanEdit()`.

Clipboard: `copyCellSelection`, `pasteCellText`, `clearCellSelection`.

Fill: `startCellFill`, `updateCellFill`, `endCellFill`, `getCanFillColumn`, `getCellFillValue`.

History: `undoCellChanges`, `redoCellChanges`, `getCanUndoCellChanges`, `getCanRedoCellChanges`, `clearCellHistory`, `recordCellChanges`.

### `<table.Grid />` props

| Prop                | Type                                               | Default                        | Description                                                              |
| ------------------- | -------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| `theme`             | `GigatableTheme`                                   | light                          | Presets: `themes.light`, `themes.dark`, `themes.minimal`, `themes.giga`. |
| `maxHeight`         | `string`                                           | `var(--gt-table-height, 90vh)` | Height the grid scrolls within.                                          |
| `rowHeight`         | `number`                                           | theme row height               | Fixed row height in px.                                                  |
| `aria-label`        | `string`                                           | —                              | Accessible name of the grid.                                             |
| `className`         | `string`                                           | —                              | Classes for the outer element.                                           |
| `ref`               | `Ref<HTMLDivElement>`                              | —                              | The scroll container.                                                    |
| `showFooter`        | `boolean`                                          | `false`                        | Sticky footer from the columns' `footer` definitions.                    |
| `virtualizeColumns` | `boolean`                                          | `true`                         | Render only unpinned columns in view. Ignored with grouped headers.      |
| `stretchColumns`    | `boolean`                                          | `true`                         | Grow columns to fill the grid until one is sized by hand.                |
| `rowComponent`      | `ComponentType<GigatableRowComponentProps<TData>>` | —                              | Wraps each body `<tr>`. Spread `rowProps`, render `children`.            |
| `getRowClassName`   | `(row) => string \| undefined`                     | —                              | Extra classes per row.                                                   |
| `onClipboardError`  | `(error: unknown) => void`                         | —                              | The context menu's Paste could not read the clipboard.                   |

### Editors

`GridEditor` has `kind: "inline" | "overlay" | "value"`. The table owns the session: an editor calls `commit(value, { move? })`, `close({ move? })` or `cancel()` from its `GridEditorProps` and never opens or closes itself. Built in: `textEditor()`, `numberEditor()`, `overlayEditor(render, { startsOnType, leavesOnTab, pastesIntoGrid })`. Custom inline editors use `handleEditorKeyDown` and `gridCellInputClassName`.

The optional cells kit (`src/gigatable/cells/`) adds `selectEditor`, `dateEditor`, `numberCellEditor`, `popoverEditor`, `dialogEditor`, the displays `BadgeCell`, `ProgressCell`, `CellTrigger`, and the parsers `parseSelectValue`, `parseIsoDateValue`, `parseNumberCellValue`. It imports only from the core barrel.

### Tests

- Grid feature tests live in `src/gigatable/test/` and use a React-free harness, `test/harness.ts`. `createHarness()` builds a table with `constructTable` and TanStack Store bindings and wires `onCellsChange` → `applyCellChanges` → new `data`, the way a component would. Tests call table APIs and assert on `harness.calls`, `harness.getData()` and `harness.cell(rowId, columnId)`.
- Put new behavior in a feature so the harness can reach it. Add a test there for any feature change.
- `src/gigatable/theme/utils.test.ts` covers `resolveTheme`; `src/gigatable/cells/cells.test.tsx` covers the display cells and pure helpers with `renderToStaticMarkup`.
- Vitest runs in the `node` environment (`vitest.config.ts`). There is no DOM test environment; grid components are not unit-tested.
- The CLI has its own tests: `pnpm --dir gigatable test`. The root Vitest config excludes `gigatable/`.
- `test/` and all `*.test.ts(x)` files are excluded from the CLI templates.

### Naming Conventions

- **Files**: kebab-case (`gigatable-grid.tsx`, `grid-editing-feature.ts`)
- **Features**: `grid-<name>-feature.ts` exporting `grid<Name>Feature`, with interfaces named `TableState_Grid<Name>`, `TableOptions_Grid<Name>`, `ColumnDef_Grid<Name>`, `Table_Grid<Name>` as TanStack does
- **Components**: PascalCase (`GigatableGrid`, `GigatableGridRow`)
- **Hooks**: camelCase with `use` prefix (`useGigatable`, `useColumnSizeVars`)
- **Types/Interfaces**: PascalCase (`GigatableGridProps`, `CellChange`)
- **Internal table instance fields**: `_grid` prefix (`_gridEditSession`, `_gridCopyBuffer`)

### TypeScript Configuration

- Root `tsconfig.json` is strict, `target` and `lib` are **es2018** (`["dom", "dom.iterable", "es2018"]`). Library source must avoid newer built-ins: no `.at()`, `Object.fromEntries`, `.toReversed()`, `.flat()` and the like. Use `last()` from `features/grid-shared.ts` instead of `.at(-1)`.
- No `any`. Feature hooks receive a table typed with their own generics; use `asGridTable(table)` to reach other features' APIs rather than casting inline.
- Root `tsconfig.json` excludes `gigatable/` (separate package with its own tsconfig).
- Path alias `@root/*` → `src/*` in root tsconfig, `vite.config.ts` and `vitest.config.ts`. Library source uses relative imports only, because it is copied into other projects.
- There is no `react-table.d.ts` augmentation file any more. Column and table option types come from each feature's `declare module "@tanstack/react-table"` block.

### Docs Site

- Pages are Markdown in `src/docs/content/`, registered in `src/docs/docs-manifest.ts` and ordered by `src/docs/content/meta.json`.
- Each page keeps its YAML frontmatter and exactly one `# H1`. Internal links are absolute with a trailing slash (`/docs/quickstart/`).
- The site compiles GitHub alerts (`> [!TIP]`, `> [!NOTE]`), package-manager tab blocks and `mermaid` fences; keep their syntax.
- `pnpm build` runs `scripts/verify-docs-migration.mjs` and `scripts/verify-seo.mjs` against the static export.

### Customization Points

- **Add demo columns**: Edit `src/columns.tsx`
- **Make a column editable**: Add `editor: textEditor()` (or another `GridEditor`) to its definition; add `parseValue` when the stored value is not a string
- **Add a grid option**: Declare it in the owning feature's `TableOptions_*` interface, default it in `getDefaultTableOptions`, document it in `USAGE.md`
- **Add a table API**: Declare it in the feature's `Table_*` interface and register it with `assignTableAPIs` in `constructTableAPIs`
- **Add a key binding or pointer gesture**: `handleKeyDown` / `bodyHandlers` in `src/gigatable/grid/gigatable-grid.tsx`, calling a table API
- **Add visual cell state**: Extend `RowInteractionState` in `grid/row-state.ts`, pass it through `gigatable-row.tsx`, and update both `memo` comparators
- **Adjust history depth**: `gridHistoryLimit` option
- **Adjust virtualization**: `ROW_OVERSCAN` in `grid/gigatable-body.tsx`; column overscan in `getCenterColumnVirtualizerOptions` (`grid/grid-hooks.ts`)
- **Theming**: Pass `theme` to `<table.Grid>`. Use a preset, spread and override one, or pass a partial `GigatableTheme`. All `--gt-*` CSS variables can also be overridden in CSS. New tokens go in `theme/types.ts`, `theme/presets.ts`, `theme/utils.ts` and `theme/utils.test.ts`

### gigatable CLI Package

`gigatable/scripts/sync-templates.ts` copies `src/gigatable/` into two templates: the core (`templates/gigatable`, without `cells/`, `test/` and test files) and the optional cells (`templates/cells`, without test files).

- `npx gigatable init` checks for `tsconfig.json` and `tailwindcss`, prompts for a target directory (default `src/gigatable`), copies the core template and installs `@tanstack/react-table@^9`, `@tanstack/react-store`, `@tanstack/react-virtual@^3` and `clsx` (`PEER_DEPS` in `commands/init.ts`).
- `npx gigatable add cells` copies the cells template into an existing v2 installation (detected by `index.ts` + `gigatable-kit.ts`) and installs nothing. A 1.x installation is detected and pointed at the migration guide.

To publish a new version:

1. Bump `version` in `gigatable/package.json`
2. Run `pnpm cli:deploy` from the repo root (or `pnpm run deploy` from `gigatable/`) — syncs templates, builds, publishes

Requirements for target projects: TypeScript, Tailwind CSS v4, React 19.2+.

If a library file imports a new package, add it to `PEER_DEPS`. If you add a directory under `src/gigatable` that must not ship, add it to the filter in `sync-templates.ts`.
