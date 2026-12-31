---
title: "Optional Cells"
description: "Install and customize Gigatable's dependency-free cells kit: selectEditor, dateEditor, numberCellEditor, popoverEditor, dialogEditor, BadgeCell, ProgressCell and CellTrigger."
summary: "Install and adapt select, date, number, popover and dialog editors plus badge and progress displays."
seoTitle: "Optional React Data Grid Cell Editors | Gigatable"
seoDescription: "Install and customize Gigatable's dependency-free cells kit: selectEditor, dateEditor, numberCellEditor, popoverEditor, dialogEditor, BadgeCell, ProgressCell and CellTrigger."
section: "customization"
sectionTitle: "Customization"
keywords:
  [
    "cells",
    "select",
    "datepicker",
    "number",
    "badge",
    "progress",
    "popover",
    "dialog",
    "editors",
  ]
audience: "consumer"
---

# Optional Cells

Gigatable core owns grid interaction and virtualization and ships text and
number editors. It does not choose product-specific selectors, date pickers,
sliders, badges, popovers or dialogs. The optional cells kit gives you
dependency-free, editable React source for those. It is a starting point that
lives in your application, not a runtime component library or a requirement
for using Gigatable.

## Install the Source Pack

Install Gigatable core first, then run:

<!-- package-manager-tabs:add-cells -->

```bash
npx gigatable add cells
pnpm dlx gigatable add cells
yarn dlx gigatable add cells
bunx gigatable add cells
```

The command asks where Gigatable is installed (default `src/gigatable`),
confirms before overwriting an existing `cells/` directory, and copies the
source into it. It installs no packages. It refuses a 1.x installation; run
`npx gigatable init` first and see
[Migrating from v1](/docs/migrating-from-v1/).

Import from that local directory:

```tsx
import {
  BadgeCell,
  CellTrigger,
  dateEditor,
  dialogEditor,
  numberCellEditor,
  parseIsoDateValue,
  parseNumberCellValue,
  parseSelectValue,
  popoverEditor,
  ProgressCell,
  selectEditor,
  type CellOption,
  type CellTone,
} from "./gigatable/cells";
```

`gigatable init` intentionally does not include this folder. Run the add
command only when the application needs it.

## What Is in the Kit

| Kind     | Exports                                                                           |
| -------- | --------------------------------------------------------------------------------- |
| Editors  | `selectEditor`, `dateEditor`, `numberCellEditor`, `popoverEditor`, `dialogEditor` |
| Displays | `BadgeCell`, `ProgressCell`, `CellTrigger`                                        |
| Parsers  | `parseSelectValue`, `parseIsoDateValue`, `parseNumberCellValue`                   |
| Helpers  | `useCellOverlay`, `cellToneColors`, `resolveCellLabel`                            |

Every editor factory returns a `GridEditor` for the column's `editor` option.
The displays are plain components for the column's `cell` renderer. The
parsers are column `parseValue` functions, so pasted text follows the same
rules as the editor.

## Interaction Contract

The editors follow the grid's standard activation:

- A single click selects the cell.
- Enter, F2, double-click and Alt/Option+click open the editor.
- Alt/Option+ArrowDown opens the overlay editors (select, date, popover, dialog).
- Typing opens `selectEditor` on the first matching option and starts
  `numberCellEditor`'s number field with the typed character.
- Escape cancels. Tab leaves `selectEditor` and `dateEditor` for the next cell
  without saving; inside popovers and dialogs it moves between fields.

Create editors and option arrays at module scope so column definitions keep a
stable identity.

## Selectors With Badge Views

`selectEditor` is a keyboard-first listbox: arrow keys, Home, End, typeahead,
Enter or Space to pick, Escape to cancel. Pair it with `BadgeCell` for the
display and `parseSelectValue` so paste only accepts known options.

```tsx
import { type GigatableColumnDef } from "./gigatable";
import {
  BadgeCell,
  parseSelectValue,
  selectEditor,
  type CellOption,
  type CellTone,
} from "./gigatable/cells";

type TicketStatus = "new" | "investigating" | "waiting" | "resolved";
type Ticket = { id: string; status: TicketStatus };

const statusOptions: ReadonlyArray<CellOption<TicketStatus>> = [
  { value: "new", label: "New" },
  { value: "investigating", label: "Investigating" },
  { value: "waiting", label: "Waiting" },
  { value: "resolved", label: "Resolved" },
];

const statusTone: Record<TicketStatus, CellTone> = {
  new: "info",
  investigating: "warning",
  waiting: "neutral",
  resolved: "success",
};

const renderStatus = (value: TicketStatus) => (
  <BadgeCell
    label={
      statusOptions.find((option) => option.value === value)?.label ?? value
    }
    tone={statusTone[value]}
  />
);

const statusColumn: GigatableColumnDef<Ticket> = {
  accessorKey: "status",
  header: "Status",
  size: 125,
  cell: ({ row }) => renderStatus(row.original.status),
  editor: selectEditor<Ticket, TicketStatus>({
    options: statusOptions,
    ariaLabel: (row) => `Status for ${row.id}`,
    renderOption: (_option, value) => renderStatus(value),
  }),
  parseValue: parseSelectValue(statusOptions),
  getClearedValue: () => "new",
};
```

`parseSelectValue(options)` matches a value or a label case-insensitively,
ignores disabled options, and rejects anything else. Set `getClearedValue`
when `null` is not a valid value for the column.

## Dates

`dateEditor` is a calendar for ISO `YYYY-MM-DD` strings. Arrow keys move by
day and week, PageUp and PageDown by month, Home and End within the week, and
Enter or Space picks the day. A paste while the calendar is open goes into the
grid.

```tsx
{
  accessorKey: "dueDate",
  header: "Due",
  size: 135,
  editor: dateEditor<Ticket>({
    ariaLabel: (row) => `Due date for ${row.id}`,
    min: "2026-01-01",
    max: "2027-12-31",
  }),
  parseValue: parseIsoDateValue,
  getClearedValue: () => "",
}
```

`parseIsoDateValue` accepts a real ISO date, turns blank text into `null`, and
rejects anything else. It does not apply `min` and `max`; wrap it when pasted
dates must respect the same bounds.

## Numbers and Progress

`numberCellEditor` is an inline editor that keeps values as numbers and clamps
them to `min` and `max`. `variant: "range"` pairs a slider with the number
field. `ProgressCell` is a matching read-only display.

```tsx
{
  accessorKey: "progress",
  header: "Resolution",
  size: 175,
  cell: ({ row }) => (
    <ProgressCell
      value={row.original.progress}
      label={`Resolution progress for ${row.original.id}`}
      tone={row.original.progress === 100 ? "success" : "info"}
    />
  ),
  editor: numberCellEditor<Ticket>({
    ariaLabel: (row) => `Resolution progress for ${row.id}`,
    min: 0,
    max: 100,
    step: 1,
    variant: "range",
    suffix: "%",
    tone: (value) => (value === 100 ? "success" : "info"),
  }),
  parseValue: parseNumberCellValue(0, 100),
  getClearedValue: () => 0,
}
```

`parseNumberCellValue(min?, max?)` clamps to the bounds, accepts a decimal
comma, turns blank text into `null`, and rejects text that is not a number.
With `variant: "range"` typing on the selected cell does not start the editor;
open it with Enter, F2 or a double-click.

## Popovers and Dialogs

`popoverEditor` and `dialogEditor` wrap a form you supply. Both keep a draft:
`renderEditor` receives `{ value, onChange }`, and nothing reaches the grid
until Save. Escape, Cancel, or a press outside the popover or on the dialog
backdrop discards the draft. `CellTrigger` is the display that reads as
something to open; it is not a control, the grid opens the editor.

```tsx
{
  accessorKey: "customer",
  header: "Customer",
  size: 165,
  cell: ({ row }) => <CellTrigger>{row.original.customer}</CellTrigger>,
  editor: popoverEditor<Ticket, string>({
    ariaLabel: (row) => `Customer for ${row.id}`,
    renderEditor: ({ value, onChange }) => (
      <input
        aria-label="Customer"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    ),
    details: (value) => <p>Editing {value}</p>,
  }),
}
```

```tsx
{
  accessorKey: "summary",
  header: "Conversation",
  size: 130,
  cell: () => <CellTrigger variant="button">Edit ticket</CellTrigger>,
  editor: dialogEditor<Ticket, string>({
    title: (_value, row) => `Ticket ${row.id}`,
    description: "Internal summary of the conversation.",
    renderEditor: ({ value, onChange }) => (
      <textarea
        autoFocus
        rows={8}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    ),
  }),
  enableCellFill: false,
  getClearedValue: () => "",
}
```

`dialogEditor` uses the native `<dialog>` element as a modal. Both editors
focus the first `input`, `select`, `textarea` or `button` in their panel.

## Options Reference

### `selectEditor<TData, TValue extends string>(options)`

| Option         | Type                                                                    | Purpose                                        |
| -------------- | ----------------------------------------------------------------------- | ---------------------------------------------- |
| `options`      | `ReadonlyArray<CellOption<TValue>>`                                     | Selectable values. Required                    |
| `ariaLabel`    | `string \| ((row: TData) => string)`                                    | Accessible name of the list. Required          |
| `placeholder`  | `string`                                                                | Text for an empty list. Default `"No options"` |
| `renderOption` | `(option: CellOption<TValue> \| undefined, value: TValue) => ReactNode` | Rich option rendering                          |

`CellOption<TValue>` is `{ value: TValue; label: string; disabled?: boolean }`.

### `dateEditor<TData>(options)`

| Option      | Type                                 | Purpose                                   |
| ----------- | ------------------------------------ | ----------------------------------------- |
| `ariaLabel` | `string \| ((row: TData) => string)` | Accessible name of the calendar. Required |
| `min`       | `string`                             | Earliest allowed `YYYY-MM-DD`             |
| `max`       | `string`                             | Latest allowed `YYYY-MM-DD`               |

### `numberCellEditor<TData>(options)`

| Option      | Type                                        | Default    | Purpose                            |
| ----------- | ------------------------------------------- | ---------- | ---------------------------------- |
| `ariaLabel` | `string \| ((row: TData) => string)`        | required   | Accessible name of the input       |
| `min`       | `number`                                    | —          | Lowest committed value             |
| `max`       | `number`                                    | —          | Highest committed value            |
| `step`      | `number`                                    | `1`        | Increment                          |
| `variant`   | `"number" \| "range"`                       | `"number"` | Number input, or slider plus input |
| `tone`      | `CellTone \| ((value: number) => CellTone)` | `"info"`   | Slider colour                      |
| `suffix`    | `string`                                    | —          | Text shown beside the value        |

### `popoverEditor<TData, TValue>(options)`

| Option             | Type                                                                         | Purpose                                  |
| ------------------ | ---------------------------------------------------------------------------- | ---------------------------------------- |
| `ariaLabel`        | `string \| ((row: TData) => string)`                                         | Accessible name of the popover. Required |
| `renderEditor`     | `(props: { value: TValue; onChange: (value: TValue) => void }) => ReactNode` | The form. Required                       |
| `details`          | `ReactNode \| ((value: TValue, row: TData) => ReactNode)`                    | Content below the form                   |
| `contentClassName` | `string`                                                                     | Extra panel classes                      |

### `dialogEditor<TData, TValue>(options)`

| Option         | Type                                                                         | Purpose                  |
| -------------- | ---------------------------------------------------------------------------- | ------------------------ |
| `title`        | `string \| ((value: TValue, row: TData) => string)`                          | Dialog heading. Required |
| `description`  | `string \| ((value: TValue, row: TData) => string)`                          | Supporting copy          |
| `renderEditor` | `(props: { value: TValue; onChange: (value: TValue) => void }) => ReactNode` | The form. Required       |

### Displays

| Component      | Props                                                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BadgeCell`    | `label: string`, `tone?: CellTone` (default `"neutral"`), `className?: string`                                                                                       |
| `ProgressCell` | `value: number`, `label: string`, `max?: number` (default `100`), `tone?: CellTone` (default `"info"`), `formatValue?: (value, max) => string`, `className?: string` |
| `CellTrigger`  | `children`, `ariaLabel?: string`, `variant?: "text" \| "button"` (default `"text"`), `className?: string`                                                            |

`ProgressCell` renders a `role="progressbar"` and shows a rounded percentage
unless `formatValue` is given.

## Tones

`CellTone` is `"neutral" | "info" | "success" | "warning" | "danger"`.
`cellToneColors` maps each tone to the colour the kit uses; edit it in
`cells/types.ts` to match your palette.

```tsx
import { cellToneColors } from "./gigatable/cells";

<span style={{ color: cellToneColors.warning }}>Late</span>;
```

## Building Your Own Overlay

`useCellOverlay(cellRef, panelRef, { gap, onDismiss })` positions a portalled
panel against the edited cell, below it when it fits and above otherwise,
keeps it there while the grid scrolls, copies the grid's theme variables onto
it, and calls `onDismiss` on a pointer press outside the panel. The panel needs
`position: fixed` and must not take a `style` prop of its own. `gap` defaults
to `6`.

```tsx
import { useRef } from "react";
import { createPortal } from "react-dom";
import { overlayEditor, type GridEditorProps } from "./gigatable";
import { useCellOverlay } from "./gigatable/cells";

function NotePanel({ value, cellRef, commit, cancel }: GridEditorProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useCellOverlay(cellRef, panelRef, { onDismiss: cancel });

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Note"
      className="fixed z-50 rounded-md border border-(--gt-cell-border-color) bg-(--gt-row-bg) p-3"
      onKeyDown={(event) => {
        if (event.key === "Escape") cancel();
      }}
    >
      <button type="button" autoFocus onClick={() => commit("")}>
        Clear note
      </button>
      <p>{String(value ?? "")}</p>
    </div>,
    document.body,
  );
}

export const noteEditor = overlayEditor((props) => <NotePanel {...props} />);
```

## Adapt the Source

The kit is yours after it is copied. Change markup, classes, labels and
behaviour directly in `cells/`. The editors depend only on the public exports
of your local `./gigatable` barrel (`overlayEditor`, `handleEditorKeyDown`,
`GridEditor`, `GridEditorProps`), so they keep working as long as those do.

Continue with [Custom Editors](/docs/custom-inputs/) to write editors from
scratch.
