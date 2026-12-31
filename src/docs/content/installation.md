---
title: "Installation"
description: "Install Gigatable into a React 19.2, TypeScript and Tailwind CSS v4 project with npm, pnpm, yarn or bun, then verify the copied source."
summary: "Install Gigatable with npm, pnpm, yarn, or bun."
seoTitle: "Install the Gigatable React Data Grid | Gigatable"
seoDescription: "Install Gigatable into a React 19.2, TypeScript and Tailwind CSS v4 project with npm, pnpm, yarn or bun, then verify the copied source."
section: "start"
sectionTitle: "Start"
keywords:
  [
    "install",
    "cli",
    "requirements",
    "tailwind",
    "typescript",
    "tanstack table v9",
  ]
audience: "consumer"
---

# Installation

Gigatable is shipped as a shadcn-style source installer. The CLI copies the React component files into your app so you own the code after installation.

## Requirements

Gigatable expects a modern React TypeScript project:

| Requirement  | Version                      |
| ------------ | ---------------------------- |
| React        | 19.2 or newer                |
| TypeScript   | enabled with `tsconfig.json` |
| Tailwind CSS | v4                           |
| Node.js      | 18 or newer (for the CLI)    |

React 19.2 is a hard floor: the grid uses `useEffectEvent`, which earlier React 19 releases do not ship.

## Install With Your Package Manager

Run one of these commands from the root of your app:

<!-- package-manager-tabs -->

```bash
npx gigatable init
pnpm dlx gigatable init
yarn dlx gigatable init
bunx gigatable init
```

## What the CLI does

The init command checks for `tsconfig.json` and Tailwind CSS, detects your package manager, prompts for a target directory, and copies the source into that directory. The default destination is `src/gigatable`. If the directory already exists, the CLI asks before replacing it.

It also installs the runtime dependencies Gigatable needs:

```bash
@tanstack/react-table@^9
@tanstack/react-store
@tanstack/react-virtual@^3
clsx
```

Gigatable is built on TanStack Table v9, whose state lives in TanStack Store; that is why `@tanstack/react-store` is installed alongside it.

The website presents these commands as package-manager tabs. They all run the
same `init` workflow.

## Optional Cell Source

`gigatable init` includes the grid interaction layer and its text and number
editors, not domain-specific selectors, dates, range inputs, badges, progress
displays, popovers, or dialogs. Applications own that UI.

After installing the core, you can add the dependency-free optional source pack:

<!-- package-manager-tabs:add-cells -->

```bash
npx gigatable add cells
pnpm dlx gigatable add cells
yarn dlx gigatable add cells
bunx gigatable add cells
```

The command validates the existing Gigatable root, asks where it is installed,
and copies editable source into its `cells/` directory. It confirms before
overwriting and installs no packages. Adapt the editors and displays to your
product and design system. Continue with [Optional Cells](/docs/optional-cells/)
for the editor factories and typed column examples.

## TypeScript setup

There is none. Column options such as `editor` and `parseValue` are typed by the grid's own features, so you do not add anything to `tsconfig.json`. Type your columns with `GigatableColumnDef<TData>`:

```tsx
import type { GigatableColumnDef } from "./gigatable";

const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "name", header: "Name" },
];
```

## Import path

After installation, import from the local directory the CLI copied into your project:

```tsx
import {
  applyCellChanges,
  textEditor,
  themes,
  useGigatable,
} from "./gigatable";
```

If you choose a different target path during installation, adjust the import path to match it.

## Verify the Installation

Import the barrel and render a minimal read-only grid:

```tsx
import { useGigatable, type GigatableColumnDef } from "./gigatable";

type Person = { id: string; name: string };

const columns: GigatableColumnDef<Person>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Name" },
];
const data: Person[] = [{ id: "1", name: "Ada" }];
const getRowId = (row: Person) => row.id;

export function PeopleGrid() {
  const table = useGigatable({ columns, data, getRowId });

  return (
    <table.AppTable>
      <table.Grid aria-label="People" />
    </table.AppTable>
  );
}
```

Continue with [Quickstart](/docs/quickstart/) to make it editable.

## Troubleshooting

| Problem                                   | Fix                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `useEffectEvent` is not exported by React | Upgrade `react` and `react-dom` to 19.2 or newer                                     |
| `editor` is not a known column property   | Type the columns as `GigatableColumnDef<TData>`, not TanStack's bare `ColumnDef`     |
| Type errors from `@tanstack/react-table`  | Confirm version 9 is installed; Gigatable 2 does not run on v8                       |
| Tailwind utilities do not render          | Confirm the app uses Tailwind CSS v4 and that it scans the directory Gigatable is in |
| CLI chooses the wrong package manager     | Run the corresponding `npx`, `pnpm dlx`, `yarn dlx`, or `bunx` command               |
| Import cannot be resolved                 | Match the import path to the directory chosen during `init`                          |
| `add cells` reports a 1.x installation    | Re-run `init` first; see [Migrating from 1.x](/docs/migrating-from-v1/)              |
