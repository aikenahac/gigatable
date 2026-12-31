---
title: "Theming & Distribution"
description: "Understand theme tokens, CLI sync, and release flow. Architecture and contribution guidance for Gigatable’s React data grid source."
summary: "Understand theme tokens, CLI sync, and release flow. Architecture and contribution guidance for Gigatable’s React data grid source."
seoTitle: "Theming & Distribution | Gigatable Contributor Docs"
seoDescription: "Understand theme tokens, CLI sync, and release flow. Architecture and contribution guidance for Gigatable’s React data grid source."
section: "contributing"
sectionTitle: "Contributing"
keywords:
  ["distribution", "cli", "publish", "theme", "templates", "agent skill"]
audience: "contributor"
---

# Theming & Distribution

This page covers the two systems around the grid: how a theme becomes CSS variables, and how the source reaches consumer projects and coding agents.

## Theme pipeline

```mermaid
graph LR
  ThemeProp["theme prop on table.Grid"] --> Resolve["resolveTheme"]
  Light["themes.light defaults"] --> Resolve
  Resolve --> Vars["--gt-* CSS variables"]
  Vars --> GridStyle["inline style on .gt-grid"]
  Vars --> Menu["context menu portal (themeVars)"]
  GridStyle --> Classes["Tailwind classes and GRID_CSS read var(--gt-*)"]
  GridStyle --> Overlays["cells/ overlays copy variables from the cell"]
```

`GigatableTheme` is a partial object grouped by `header`, `row`, `cell`, `selection`, `paste` and `fill`. `resolveTheme(theme)` in `theme/utils.ts` merges each group over `themes.light` and returns a flat record of custom properties. Size-like fields accept numbers, which become pixel strings, so `30` and `"30px"` are equivalent.

`GigatableGrid` spreads the record into the inline style of its outer `.gt-grid` element. Everything inside reads the variables, either from Tailwind arbitrary-value classes such as `bg-(--gt-header-bg)` or from `GRID_CSS` in `grid/grid-dom.ts`, which the grid renders once as a `<style href="gigatable" precedence="default">` element. No component reads the theme object after resolution, with one exception: the grid parses `--gt-row-height` and `--gt-header-height` back to numbers for the row virtualizer and scroll padding. The `rowHeight` prop overrides the first.

Anything portalled out of the grid does not inherit the variables. The context menu receives the resolved record as its `themeVars` prop. Overlay editors in `cells/` copy a fixed list of variables from the edited cell's computed style (`readCellPortalStyle` in `cells/portal-theme.ts`).

## Variables

| Theme group | Variables                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `header`    | `--gt-header-bg`, `--gt-header-text-color`, `--gt-header-border-color`, `--gt-header-height`, `--gt-header-font-size`, `--gt-header-font-family`, `--gt-header-font-weight` |
| `row`       | `--gt-row-height`, `--gt-row-bg`, `--gt-row-hover-bg`                                                                                                                       |
| `cell`      | `--gt-cell-border-color`, `--gt-cell-font-size`, `--gt-cell-font-family`, `--gt-cell-font-weight`, `--gt-cell-text-color`, `--gt-cell-padding-x`, `--gt-cell-padding-y`     |
| `selection` | `--gt-selection-outline`, `--gt-range-bg`                                                                                                                                   |
| `paste`     | `--gt-paste-highlight-bg`, `--gt-paste-highlight-border`                                                                                                                    |
| `fill`      | `--gt-fill-preview-bg`, `--gt-fill-preview-text-color`                                                                                                                      |

Column widths and pinned offsets are also CSS variables (`--gt-col-<id>-size`, `-start`, `-after`), but they are written to the `<table>` by `useColumnSizeVars`, not by the theme.

The grid's `maxHeight` prop defaults to `var(--gt-table-height, 90vh)`. That variable is not a theme token; a consumer sets it in CSS on a wrapper.

For theme changes, update `theme/types.ts`, `theme/presets.ts`, `theme/utils.ts` and `theme/utils.test.ts` together. A new token must have a value in `themes.light`, because the resolver falls back to it with a non-null assertion. Give it a value in `dark`, `minimal` and `giga` too so the presets stay complete.

## Distribution model

Gigatable is distributed as source. The npm package `gigatable` is a CLI that copies templates; it contains no compiled React code.

```mermaid
graph TD
  Source["src/gigatable"] --> Sync["syncTemplates()"]
  Sync --> Core["gigatable/templates/gigatable"]
  Sync --> Cells["gigatable/templates/cells"]
  Core --> Build["tsc build of the CLI"]
  Cells --> Build
  Build --> Publish["npm publish"]
  Publish --> Init["npx gigatable init"]
  Publish --> Add["npx gigatable add cells"]
  Init --> Target["consumer src/gigatable"]
  Add --> TargetCells["consumer src/gigatable/cells"]
```

### Template sync

`gigatable/scripts/sync-templates.ts` exports `syncTemplates()`, which rebuilds both templates from `src/gigatable`:

- **Core** (`templates/gigatable`): everything in `src/gigatable` except the `test/` directory, any `*.test.ts` or `*.test.tsx` file, and the `cells/` directory.
- **Cells** (`templates/cells`): `src/gigatable/cells` without its test files.

Each template directory is removed before copying, so deleted source files do not linger. `USAGE.md` is part of the core template. `gigatable/templates/` is git-ignored: it exists only as build output of the sync.

`gigatable/scripts/prepare.ts` runs the sync alone; it is the CLI package's `prepare` script and is also available from the repository root as `pnpm cli:prepare`. `gigatable/scripts/deploy.ts` syncs, runs the package's `build` (`tsc`), then `npm publish`; from the root that is `pnpm cli:deploy`.

### `init`

`gigatable/src/commands/init.ts`:

1. Finds the project root by walking up to the nearest `package.json`.
2. Requires a `tsconfig.json` (`detect-ts.ts`) and `tailwindcss` in `dependencies` or `devDependencies` (`detect-tw.ts`), and exits otherwise.
3. Detects the package manager from lockfiles (`detect-pm.ts`): `bun.lockb`, `pnpm-lock.yaml`, `yarn.lock`, else npm.
4. Prompts for the target path, default `src/gigatable`. An existing directory is replaced only after confirmation.
5. Copies `templates/gigatable`.
6. Installs `@tanstack/react-table@^9`, `@tanstack/react-store`, `@tanstack/react-virtual@^3` and `clsx`.

The dependency list is the `PEER_DEPS` constant. Change it when the library starts or stops importing a package.

### `add cells`

`gigatable/src/commands/add-cells.ts` runs the same TypeScript and Tailwind checks, prompts for the Gigatable directory, and copies `templates/cells` into its `cells/` folder. It installs no dependencies.

`isGigatableRoot` accepts a directory that contains `index.ts` and `gigatable-kit.ts`. `isLegacyGigatableRoot` recognizes a 1.x installation by `data-table/gigatable.tsx`; in that case the error tells the user to run `init` first and points at [Migrating from v1](/docs/migrating-from-v1/). An existing `cells/` folder is overwritten only after confirmation. `copyCellsTemplate` is exported so `gigatable/src/commands/__tests__/add-cells.test.ts` can exercise the copy without prompts.

> [!NOTE]
> If you rename `gigatable-kit.ts` or move `index.ts`, update `isGigatableRoot`, or `add cells` will stop recognizing new installations.

### CLI files

| File                                                               | Responsibility                                                             |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `gigatable/src/cli/index.ts`                                       | Dispatches `init`, `add cells` and `help`.                                 |
| `gigatable/src/commands/init.ts`                                   | Core install.                                                              |
| `gigatable/src/commands/add-cells.ts`                              | Optional cells install.                                                    |
| `gigatable/src/utils/detect-pm.ts`, `detect-ts.ts`, `detect-tw.ts` | Project detection, each with a test under `gigatable/src/utils/__tests__`. |
| `gigatable/scripts/sync-templates.ts`, `prepare.ts`, `deploy.ts`   | Template sync and publishing.                                              |

The CLI is a separate package with its own `package.json`, lockfile, `tsconfig.json` and Vitest config. The root `tsconfig.json` and root Vitest config both exclude `gigatable/`. Run its tests with `pnpm --dir gigatable test`.

## Agent skill

`skills/gigatable/` is a second distribution channel: guidance for coding agents, installed with `npx skills add aikenahac/gigatable --skill gigatable` or the fallback installers.

| Path                                         | Purpose                                                                            |
| -------------------------------------------- | ---------------------------------------------------------------------------------- |
| `skills/gigatable/SKILL.md`                  | Entry point. Frontmatter holds only `name` and `description`.                      |
| `skills/gigatable/references/*.md`           | Topic references that `SKILL.md` routes to.                                        |
| `skills/gigatable/agents/openai.yaml`        | Agent interface metadata.                                                          |
| `scripts/skills/release.json`                | The skill's own release version (`skills-vX.Y.Z`), independent of the npm version. |
| `scripts/skills/agents.json`                 | Registry of supported agents and their skill directories.                          |
| `scripts/install-gigatable-skill.sh`, `.ps1` | Generated installers. Do not edit by hand.                                         |

The scripts in `scripts/skills/`, with their root `package.json` commands:

| Command                           | Script                    | What it does                                                                                                                                                                                       |
| --------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm skills:sync-agents`         | `sync-agent-registry.mjs` | Regenerates `agents.json` from the upstream skills CLI's agent list.                                                                                                                               |
| `pnpm skills:generate-installers` | `generate-installers.mjs` | Writes both installers from the registry and release version. With `--check` it only verifies they are current.                                                                                    |
| `pnpm skills:validate`            | `validate.mjs`            | Checks the `SKILL.md` frontmatter and length, that every required reference exists and is linked, the `agents/openai.yaml` fields, and that the installers match `agents.json` and `release.json`. |
| `pnpm skills:package`             | `package.mjs`             | Runs validation and the installer check, then writes `dist/skills/` with `gigatable-skill.zip`, both installers and `SHA256SUMS`.                                                                  |
| `pnpm skills:test`                | `test-installers.mjs`     | Runs the installer tests with `node --test`.                                                                                                                                                       |

When the public API changes, update the skill references alongside `USAGE.md` and these docs.

## Contributor checklist

- Changed `src/gigatable`: run `pnpm test`, and update `USAGE.md` if the public API moved. Templates are regenerated by `prepare` and `deploy`.
- Added a directory under `src/gigatable` that should not ship: add it to the filter in `sync-templates.ts`.
- Added an import of a new package in the library: add it to `PEER_DEPS` in `init.ts`.
- Changed CLI behavior: add or update tests under `gigatable/src/commands/__tests__` or `gigatable/src/utils/__tests__`.
- Changed the skill: run `pnpm skills:validate`, and `pnpm skills:generate-installers` if the release version or registry changed.
