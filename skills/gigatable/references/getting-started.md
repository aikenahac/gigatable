# Getting Started

## Requirements

Gigatable 2 expects:

- React 19.2 or newer;
- TypeScript with a `tsconfig.json` in the project root;
- Tailwind CSS v4;
- `@tanstack/react-table` 9, `@tanstack/react-store`, `@tanstack/react-virtual` 3, and `clsx` (installed by the CLI).

Gigatable is source-installed. The CLI copies its React code into the application instead of adding a runtime `gigatable` dependency.

## Check for an existing install first

| Found in the gigatable folder      | Version | Action                                                                                                                             |
| ---------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `gigatable-kit.ts` and `features/` | 2       | Use this guide.                                                                                                                    |
| `data-table/gigatable.tsx`         | 1.x     | Follow that copy's own `USAGE.md`, or migrate with https://gigatable.dev/docs/migrating-from-v1/. Do not write v2 code against it. |
| Nothing                            | —       | Install below.                                                                                                                     |

## Install

Run one command from the application root, matching the project's package manager:

```bash
npx gigatable init
pnpm dlx gigatable init
yarn dlx gigatable init
bunx gigatable init
```

The interactive command checks for `tsconfig.json` and Tailwind CSS v4, detects the package manager, asks for a destination (default `src/gigatable`), copies the source, and installs:

```text
@tanstack/react-table@^9
@tanstack/react-store
@tanstack/react-virtual@^3
clsx
```

If the destination exists, the CLI asks before overwriting and then **replaces the whole folder**. Inspect it for application changes first and never confirm an overwrite of customized source without the user's agreement.

There is no TypeScript setup step: column options and table APIs are typed by the features. Do not add a `types/react-table.d.ts` include.

Optional starter editors and display cells (select, date, number, popover, dialog, badge, progress) are a separate copy step, see `custom-cell-components.md`:

```bash
npx gigatable add cells
```

## Render a first table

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

export function PeopleGrid({ initialRows }: { initialRows: Person[] }) {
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

What each piece does:

- `getRowId` — required in practice; selection, history, and change batches identify rows by id.
- `onCellsChange` + `applyCellChanges` — the table never changes `data`; the app applies each batch.
- `editor` — makes a column editable. `id` has none, so it is read-only and skipped by paste, fill, and clear.
- `enableCellPaste`, `enableCellClear`, `cellFillMode`, `enableColumnResizing` — off unless set.
- `<table.Grid />` must be inside `<table.AppTable>`.

`defaultColumn: { editor: textEditor() }` makes every column editable with the text editor. Prefer explicit editors and `parseValue` for typed values.

## Diagnose setup failures

| Symptom                                                     | Check                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Import cannot be resolved                                   | Match the import to the chosen copied directory                                                              |
| `useGigatable` returns no `.Grid` / type errors on `editor` | The install is 1.x (`data-table/gigatable.tsx`); see the table above                                         |
| Type errors from `@tanstack/react-table`                    | Version 9 is required; `@tanstack/react-store` must be installed                                             |
| Edits, paste, or fill do nothing                            | `onCellsChange` is missing or does not update `data`; the column has no `editor`; the feature is not enabled |
| Selection jumps or undo hits the wrong row                  | `getRowId` is missing or not stable                                                                          |
| Undo/redo buttons never enable                              | The component has no `selector`; see `customization-and-performance.md`                                      |
| Styling is missing                                          | Confirm Tailwind v4 scans files under the copied path                                                        |
| Existing behavior differs from this guide                   | Inspect the installed barrel, options, and types; the local copy wins                                        |
