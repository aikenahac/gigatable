# Gigatable

**The open-source, source-installed React data grid with Excel-like interactions and TanStack control.**

Gigatable adds editable cells, range selection, Excel-compatible copy/paste, fill handles, resizing, virtualization, and undo/redo to TanStack Table. Run `npx gigatable init` to install the TypeScript source directly in your app.

[![CI](https://github.com/aikenahac/gigatable/actions/workflows/ci.yml/badge.svg)](https://github.com/aikenahac/gigatable/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/gigatable.svg)](https://www.npmjs.com/package/gigatable)
[![npm downloads](https://img.shields.io/npm/dm/gigatable.svg)](https://www.npmjs.com/package/gigatable)
[![license](https://img.shields.io/badge/license-MIT-22c55e.svg)](LICENSE)

[Website](https://gigatable.dev/) · [Interactive demo](https://gigatable.dev/demo/) · [Documentation](https://gigatable.dev/docs/) · [Comparisons](https://gigatable.dev/compare/)

The core focuses on grid interaction and basic text editing; applications own
domain-specific cell UI. After `init`, run `npx gigatable add cells` for
optional, dependency-free editable source to adapt locally.
The pack includes keyboard-first custom listbox and calendar editors styled
from Gigatable variables; it does not require shadcn/ui or shadcn theme tokens.

## Product Fit

Choose Gigatable when a React application needs TanStack Table control,
spreadsheet-style data entry, and an implementation the team can inspect,
modify, and version locally.

Choose another grid when formulas, workbooks, cross-sheet references, pivoting,
extensive enterprise modules, vendor support, or a non-React platform is a core
requirement. TanStack Table is Gigatable's headless foundation, not a competing
rendered grid.

## Agent Skill

Install the `gigatable` skill to help compatible coding agents build, customize,
optimize, and troubleshoot Gigatable applications.

With the open skills CLI:

```bash
npx skills add aikenahac/gigatable --skill gigatable
```

With the reviewed macOS/Linux installer:

```bash
curl -fsSL https://github.com/aikenahac/gigatable/releases/download/skills-v2.0.0/install-gigatable-skill.sh | sh
```

With PowerShell on Windows:

```powershell
irm "https://github.com/aikenahac/gigatable/releases/download/skills-v2.0.0/install-gigatable-skill.ps1" | iex
```

Or download
[`gigatable-skill.zip`](https://github.com/aikenahac/gigatable/releases/download/skills-v2.0.0/gigatable-skill.zip)
and place its `gigatable/` folder under the local or global skills directory for
your agent.

The fallback installers prompt for agents and local/global scope. Download them
first to use non-interactive options:

```bash
sh install-gigatable-skill.sh --scope global --agents codex,claude-code --yes
```

```powershell
.\install-gigatable-skill.ps1 -Scope Global -Agents "codex","claude-code" -Yes
```

See the [Agent Skill guide](https://gigatable.dev/docs/agent-skill/) for
supported paths, version pinning, checksum verification, and manual
installation.

## Requirements

- React 19.2 or newer
- TypeScript
- Tailwind CSS v4
- TanStack Table v9 (`@tanstack/react-table@^9`), `@tanstack/react-store`, `@tanstack/react-virtual@^3` and `clsx` — installed by `npx gigatable init`

## Features

### Table Functionality

- **Cell Selection & Navigation**
  - Click to select, drag or Shift+click to select a range
  - Arrow keys, Tab, Home/End, PageUp/PageDown; Ctrl/Cmd+arrows jump to the edge
  - Shift+arrows extend the range; Ctrl/Cmd+A selects everything
  - `gridSelectionMode`: free rectangles, ranges inside one column, or a single cell

- **Editing**
  - Columns become editable by declaring an `editor`; `cell` stays a plain display
  - Built-in `textEditor()` and `numberEditor()`, custom inline editors, and `overlayEditor()` for pickers, popovers and dialogs
  - Enter, F2, double-click or typing starts an edit; Alt/Option+click or drag edits with part of the text selected
  - Escape cancels, Enter/Tab commit and move; `autoEditOnNavigate` keeps editing as you go
  - Per-row editability with `canEditCell`, per-column parsing with `parseValue`

- **Copy/Paste Operations**
  - Ctrl/Cmd+C, X and V with TSV that Excel and Google Sheets understand
  - A smaller block repeats to fill a larger selection
  - Pasting the grid's own copy goes back into the columns it came from
  - Per-column `parseValue`, `createPasteParser` and `formatCopyValue`
  - Right-click Copy / Paste menu

- **Fill Handle**
  - Drag the square at the range's corner to fill down, up or sideways
  - `cellFillMode`: `"vertical"`, `"horizontal"` or `"both"`, direction-locked per drag
  - Per-column `enableCellFill` and `formatFillPreview`

- **Clearing and Undo/Redo**
  - Delete/Backspace clear the selection as one change (`enableCellClear`)
  - Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y
  - History stores change batches, not copies of the data; depth set by `gridHistoryLimit`

- **You Own the Data**
  - Every edit, paste, fill, clear, undo and redo arrives as one batch through `onCellsChange`
  - `applyCellChanges(rows, changes)` applies it and keeps untouched rows' identity
  - `info.source` tells you what caused the change, so persisting is one code path

- **Columns**
  - Resizing with a double-click reset, width state from TanStack `columnSizing`
  - Pinned columns at the start and end, sticky header and optional footer
  - Client sorting and filtering built in; `manualSorting` / `manualFiltering` for server-side

- **Performance**
  - Row and column virtualization
  - Selection, editing and fill state live in the table's store; a key press re-renders the two or three rows it touches
  - Column widths are CSS variables, so a resize drag re-renders no body row
  - Memoized rows and cells: an edit re-renders the edited cell

- **Theming**
  - Built-in `themes.light`, `themes.dark`, `themes.minimal` and `themes.giga` presets
  - Typed `theme` prop with full TypeScript autocomplete
  - All theme values accept CSS variable references (e.g. `"var(--primary)"`)
  - Implemented via CSS custom properties — advanced users can override `--gt-*` vars in CSS

## Quick Start

```bash
npx gigatable init
```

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

Always pass `getRowId`: selection, history and change batches identify rows by id. See the [Quickstart](https://gigatable.dev/docs/quickstart/) for the full walkthrough.

## Upgrading from 1.x

Gigatable 2 is a breaking release built on TanStack Table v9. `<Gigatable>` and its `allow*` props, `EditableCell`, `meta.editable` and the handlers returned by `useGigatable` are gone: behaviour is table options, columns declare an `editor`, and your component owns the rows through `onCellsChange`. Follow the [migration guide](https://gigatable.dev/docs/migrating-from-v1/).

## Getting Started

### Prerequisites

- Node.js 18+ or compatible runtime
- pnpm (recommended) or npm

### Installation

```bash
git clone https://github.com/aikenahac/gigatable.git
cd gigatable
pnpm install
```

### Development

```bash
# Start development server with hot reload
pnpm dev
# or
pnpm start

# Run the tests
pnpm test

# Build for production
pnpm build

# Format code
pnpm format
```

## Project Structure

```
src/
├── gigatable/                        # The library — source of truth for the npm package
│   ├── index.ts                      # Public barrel export — consumers import from here
│   ├── gigatable-kit.ts              # useGigatable, applyCellChanges
│   ├── gigatable-features.ts         # The feature set and Gigatable* types
│   ├── gigatable-editors.tsx         # textEditor, numberEditor, overlayEditor
│   ├── gigatable-context-menu.tsx    # Right-click Copy / Paste menu
│   ├── use-gigatable-cell-actions.ts # Edit / write from a display cell
│   ├── tsv.ts                        # TSV parser and serializer
│   ├── features/                     # TanStack Table features
│   │   ├── grid-shared.ts            # Shared types (CellChange, GridEditor, …)
│   │   ├── grid-navigation-feature.ts
│   │   ├── grid-editing-feature.ts
│   │   ├── grid-clipboard-feature.ts
│   │   ├── grid-fill-feature.ts
│   │   └── grid-history-feature.ts
│   ├── grid/                         # The rendered grid
│   │   ├── gigatable-grid.tsx        # <table.Grid />: rendering, keyboard, pointer, clipboard
│   │   ├── gigatable-body.tsx        # Virtualized body
│   │   ├── gigatable-row.tsx         # Memoized row
│   │   ├── gigatable-cell.tsx        # Memoized cell
│   │   ├── row-state.ts              # Per-row interaction state
│   │   ├── grid-hooks.ts             # Virtualizer options, focus, sizing, drags
│   │   ├── grid-dom.ts               # DOM helpers and grid CSS
│   │   └── grid-contexts.tsx
│   ├── theme/                        # Theming API
│   │   ├── types.ts                  # GigatableTheme interface
│   │   ├── presets.ts                # themes.light, dark, minimal, giga
│   │   └── utils.ts                  # resolveTheme() — merges theme into CSS variable map
│   ├── cells/                        # Optional cells kit (npx gigatable add cells)
│   ├── test/                         # Feature tests and their React-free harness
│   └── USAGE.md                      # Cheatsheet copied into user projects by CLI
├── pages/                            # Landing page, demos, comparison pages
├── docs/                             # Documentation site and content
├── site/                             # Routing, SEO, theme
├── data/
│   └── strains.json                  # Generated biological strain data (100+ fields)
├── columns.tsx                       # 100+ column definitions for the demo
├── strains.tsx                       # Loads strains.json
└── styles.css                        # Global styles (Tailwind directives)

gigatable/                            # npm package — CLI tool only, no React code
├── src/
│   ├── cli/index.ts                  # Entry point: init, add cells
│   ├── commands/init.ts              # Init flow: validate, copy, install deps
│   ├── commands/add-cells.ts         # Copies the optional cells kit
│   └── utils/
│       ├── detect-pm.ts              # Detect npm/yarn/pnpm/bun from lockfiles
│       ├── detect-ts.ts              # Check for tsconfig.json
│       └── detect-tw.ts              # Check for tailwindcss in package.json deps
├── scripts/
│   ├── sync-templates.ts             # src/gigatable → templates
│   └── deploy.ts                     # Sync templates + build + npm publish
├── package.json
└── tsconfig.json

skills/gigatable/                     # Agent skill
scripts/
├── skills/                           # Skill validation and packaging
└── generateStrainData.js             # Faker-based data generator
```

## npm Package

The `gigatable` package distributes the grid as a shadcn-style code installer — no runtime dependency, it copies source files directly into your project.

```bash
npx gigatable init
npx gigatable add cells   # optional
```

**Requirements:** TypeScript, Tailwind CSS v4, React 19.2+.

The CLI detects your package manager and installs `@tanstack/react-table@^9`, `@tanstack/react-store`, `@tanstack/react-virtual@^3` and `clsx`.

To publish a new version:

1. Bump `version` in `gigatable/package.json`
2. Run `pnpm cli:deploy` — syncs `src/gigatable/` → `templates/`, builds, publishes

## Architecture

### Public API

Consumers import from `./gigatable`:

```typescript
import {
  applyCellChanges,
  createGigatableColumnHelper,
  gridCellInputClassName,
  handleEditorKeyDown,
  numberEditor,
  overlayEditor,
  textEditor,
  themes,
  useGigatable,
  useGigatableCellActions,
  useGigatableContext,
} from "./gigatable";
import type {
  CellChange,
  CellChangeInfo,
  GigatableColumnDef,
  GigatableGridProps,
  GigatableRowComponentProps,
  GigatableTheme,
  GridEditor,
  GridEditorProps,
} from "./gigatable";
```

### useGigatable Hook

`useGigatable(options, selector?)` takes TanStack Table v9 options plus the grid options and returns the table. The calling component re-renders on table state only for what `selector` returns, exposed as `table.state`.

```tsx
const table = useGigatable(
  {
    columns,
    data,
    getRowId,
    onCellsChange,
    gridSelectionMode: "range",
    enableCellPaste: true,
    enableCellClear: true,
    cellFillMode: "both",
    gridHistoryLimit: 50,
  },
  (state) => ({
    canUndo: state.gridHistory.past.length > 0,
    canRedo: state.gridHistory.future.length > 0,
  }),
);

<button disabled={!table.state.canUndo} onClick={() => table.undoCellChanges()}>
  Undo
</button>;
```

| Option               | Type                                             | Default          | Description                                                                |
| -------------------- | ------------------------------------------------ | ---------------- | -------------------------------------------------------------------------- |
| `onCellsChange`      | `(changes, info) => void`                        | —                | Receives every write as one batch. `info.source` says what caused it.      |
| `gridSelectionMode`  | `"range" \| "column" \| "cell"`                  | `"range"`        | Rectangles, ranges inside one column, or a single cell.                    |
| `enableCellPaste`    | `boolean`                                        | `false`          | Ctrl/Cmd+V and the context menu's Paste write into the grid.               |
| `enableCellClear`    | `boolean`                                        | `false`          | Delete/Backspace clear the selection; cut also clears.                     |
| `cellPasteMode`      | `"column-aware" \| "sequential"`                 | `"column-aware"` | Whether the grid's own copy pastes back into the columns it came from.     |
| `cellFillMode`       | `"none" \| "vertical" \| "horizontal" \| "both"` | `"none"`         | Shows the fill handle and sets the directions it drags in.                 |
| `gridHistoryLimit`   | `number`                                         | `30`             | Undo depth. `0` turns undo/redo off.                                       |
| `autoEditOnNavigate` | `boolean`                                        | `false`          | An edit committed with Enter/Tab opens the editor of the cell it lands on. |
| `flashWrittenCells`  | `boolean`                                        | `true`           | Briefly highlights cells a paste or fill wrote.                            |

Table APIs include `table.selectGridCell`, `table.moveActiveCell`, `table.startCellEditing`, `table.writeCells`, `table.copyCellSelection`, `table.pasteCellText`, `table.clearCellSelection`, `table.undoCellChanges`, `table.redoCellChanges` and `table.clearCellHistory`. See the [useGigatable reference](https://gigatable.dev/docs/use-gigatable-api/).

### Column Definition Pattern

```tsx
// Read-only
{ accessorKey: "id", header: "ID", size: 80 }

// Editable
{ accessorKey: "name", header: "Name", size: 200, editor: textEditor() }

// Editable with parsing and per-row rules
{
  accessorKey: "age",
  header: "Age",
  size: 100,
  editor: numberEditor(),
  canEditCell: (row) => row.id !== "locked",
  getClearedValue: () => null,
}
```

`defaultColumn: { editor: textEditor() }` makes every column editable. Other column options: `parseValue`, `createPasteParser`, `formatCopyValue`, `enableCellFill`, `formatFillPreview`, `getCellClassName`, `opensOnNavigate`, `meta.headerProps` and `meta.headerClassName`.

An editor exists only while its cell is edited. Write a custom one as a `GridEditor` (`kind: "inline"` with a `render` function), or use `overlayEditor(render, options)` for pickers and dialogs anchored to the cell. See the [editors reference](https://gigatable.dev/docs/editors-api/).

### Cells Kit

`npx gigatable add cells` copies optional, dependency-free source into `./gigatable/cells`:

- Editors: `selectEditor`, `dateEditor`, `numberCellEditor`, `popoverEditor`, `dialogEditor`
- Displays: `BadgeCell`, `ProgressCell`, `CellTrigger`
- Parsers: `parseSelectValue`, `parseIsoDateValue`, `parseNumberCellValue`

```tsx
{
  accessorKey: "status",
  cell: ({ row }) => <BadgeCell label={row.original.status} tone="info" />,
  editor: selectEditor<Ticket, Status>({ options: statusOptions, ariaLabel: "Status" }),
  parseValue: parseSelectValue(statusOptions),
}
```

See [Optional cells](https://gigatable.dev/docs/optional-cells/).

### Grid Props

`<table.Grid />` renders inside `<table.AppTable>`.

| Prop                | Type                                        | Default                        | Description                                                    |
| ------------------- | ------------------------------------------- | ------------------------------ | -------------------------------------------------------------- |
| `theme`             | `GigatableTheme`                            | light                          | Colours, sizes and fonts.                                      |
| `maxHeight`         | `string`                                    | `var(--gt-table-height, 90vh)` | Height the grid scrolls within.                                |
| `rowHeight`         | `number`                                    | theme row height               | Fixed row height in px.                                        |
| `aria-label`        | `string`                                    | —                              | Accessible name of the grid.                                   |
| `className`         | `string`                                    | —                              | Classes for the grid's outer element.                          |
| `ref`               | `Ref<HTMLDivElement>`                       | —                              | The scroll container.                                          |
| `showFooter`        | `boolean`                                   | `false`                        | Sticky footer from the columns' `footer` definitions.          |
| `virtualizeColumns` | `boolean`                                   | `true`                         | Render only the unpinned columns in view.                      |
| `stretchColumns`    | `boolean`                                   | `true`                         | Grow columns to fill the grid until one is sized by hand.      |
| `rowComponent`      | `ComponentType<GigatableRowComponentProps>` | —                              | Wraps each body `<tr>`, e.g. for drag-and-drop row reordering. |
| `getRowClassName`   | `(row) => string \| undefined`              | —                              | Extra classes per row.                                         |
| `onClipboardError`  | `(error) => void`                           | —                              | The context menu's Paste could not read the clipboard.         |

## Keyboard Shortcuts

| Shortcut                              | Action                                              |
| ------------------------------------- | --------------------------------------------------- |
| Click                                 | Select cell                                         |
| Shift + click, drag                   | Extend the range                                    |
| Arrow keys                            | Move the active cell                                |
| Shift + arrows                        | Extend the range                                    |
| Ctrl/Cmd + arrows                     | Jump to the edge                                    |
| Home / End                            | Start / end of the row (with Ctrl/Cmd: of the grid) |
| PageUp / PageDown                     | Move one page                                       |
| Tab / Shift + Tab                     | Next / previous cell                                |
| Enter, F2, double-click               | Edit cell (if editable)                             |
| Any printable key                     | Edit, starting with that character                  |
| Alt/Option + click or drag            | Edit with the dragged part of the text selected     |
| Alt/Option + ArrowDown                | Open the cell's picker (overlay editor)             |
| Escape                                | Cancel the edit, then collapse the range            |
| Ctrl/Cmd + A                          | Select everything                                   |
| Ctrl/Cmd + C / X / V                  | Copy, cut, paste                                    |
| Delete / Backspace                    | Clear the selection                                 |
| Ctrl/Cmd + Z                          | Undo last change                                    |
| Ctrl/Cmd + Shift + Z, Ctrl/Cmd + Y    | Redo last undone change                             |
| Right-click                           | Copy / Paste menu                                   |
| Drag the square at the range's corner | Fill                                                |
| Drag header border                    | Resize column                                       |
| Double-click header border            | Reset column width                                  |

## Column Resizing

Column resizing uses TanStack Table sizing state. Enable it as a table option:

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  enableColumnResizing: true,
  columnResizeMode: "onChange",
});
```

Drag a header border to resize and double-click it to reset. To persist widths, restore them with `initialState: { columnSizing }` and save them from `useSelector(table.atoms.columnSizing)` (from `@tanstack/react-store`) in a small component, so a resize drag does not re-render the page.

## Browser Support

Modern browsers with ES2018+ support: Chrome/Edge 90+, Firefox 88+, Safari 14+.

## Sponsors

Gigatable is supported by [Preskok ThinkTank](https://thinktank.preskok.si/en/).

<a href="https://thinktank.preskok.si/en/" target="_blank" rel="noopener noreferrer">
  <img src="public/preskok_thinktank.png" alt="Preskok Think Tank" width="220" />
</a>

## License

MIT
