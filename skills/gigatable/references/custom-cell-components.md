# Custom Cell Components

Gigatable ships grid mechanics plus `textEditor`, `numberEditor`, and `overlayEditor`. Product-specific selectors, date pickers, sliders, badges, popovers, and dialogs are application source: adapt the optional kit from `npx gigatable add cells`, or write domain components against the editor contract below.

## Classify the cell first

- **Display cells** are the column's `cell` renderer. They render a value and never own an editing lifecycle. Keep them cheap, memoizable, and free of grid subscriptions.
- **Editors** are the column's `editor` (a `GridEditor`). An editor exists only while its cell is edited; the grid opens and closes it.
- **Action cells** render buttons that run application behavior. Give the column no `editor` so paste, fill, clear, and history skip it.
- **Display cells with a shortcut** (a clear icon, an "Edit" button) use `useGigatableCellActions()` to write a value or open the column's editor.

Never render an `<input>` from `cell` to make a column editable, and never keep "is editing" state in a cell component.

## The editor contract

```ts
interface GridEditor<TData> {
  kind: "inline" | "overlay" | "value";
  render?: (props: GridEditorProps<TData>) => React.ReactNode;
  startsOnType?: boolean; // typing on the selected cell starts editing; default true for inline
  parseText?: (text: string) => unknown; // typed and pasted text, for columns without parseValue
  leavesOnTab?: boolean; // overlay only: Tab ends the edit and moves to the next cell
  pastesIntoGrid?: boolean; // overlay only: a paste ends the edit and pastes into the grid
}
```

- `inline`: `render` replaces the cell content while editing.
- `overlay`: `render` is shown next to the cell (popover, menu, dialog) while the cell keeps showing its value.
- `value`: nothing opens; the cell only takes values from paste, fill, clear, and undo.

`GridEditorProps<TData>`: `value`, `row`, `rowId`, `columnId`, `initialInput` (the key that started a type-to-edit, or `null`), `initialSelection`, `trigger`, `cellRef`, `parseValue(text)`, `commit(value, { move? })`, `close({ move? })`, `cancel()`, `pasteIntoGrid(text)`.

The grid owns the session. An editor calls `commit` (write and end), `close` (end; it saved by itself), or `cancel` (end without saving) and never unmounts itself. `move` is `"up" | "down" | "left" | "right"`.

## Write an inline editor

```tsx
import { useState } from "react";
import {
  gridCellInputClassName,
  handleEditorKeyDown,
  type GridEditor,
  type GridEditorProps,
} from "./gigatable";

function UpperCaseInput(props: GridEditorProps) {
  const [draft, setDraft] = useState(
    props.initialInput ?? String(props.value ?? ""),
  );
  return (
    <input
      autoFocus
      aria-label={`Edit ${props.columnId}`}
      className={gridCellInputClassName}
      value={draft}
      onChange={(event) => setDraft(event.target.value.toUpperCase())}
      onBlur={() => props.commit(draft)}
      onKeyDown={(event) => handleEditorKeyDown(event, props, () => draft)}
    />
  );
}

// Module scope, then: { accessorKey: "code", editor: upperCaseEditor }
const upperCaseEditor: GridEditor = {
  kind: "inline",
  startsOnType: true,
  render: (props) => <UpperCaseInput {...props} />,
};
```

- `render` must return a component element so the editor can use hooks.
- `handleEditorKeyDown(event, props, getValue, { enter? })` implements Enter/Shift+Enter (commit, move down/up), Tab/Shift+Tab (commit, move right/left), and Escape (cancel), and stops those keys from propagating. Pass `{ enter: "without-shift" }` for a multi-line editor.
- `gridCellInputClassName` makes an input fill the cell with the cell's font.
- Seed the draft from `initialInput` when it is not `null`; otherwise from `value`.
- Commit the stored type, not the text. Use `props.parseValue(draft)` to run the column's `parseValue`, and call `cancel()` when it returns `undefined`.
- An editor that does not read the row is a plain `GridEditor` and fits any table; one that does is `GridEditor<TRow>`.

## Write an overlay editor

```tsx
import { overlayEditor } from "./gigatable";

const statusEditor = overlayEditor<Ticket>(
  (props) => (
    <StatusMenu
      anchorRef={props.cellRef}
      value={props.value}
      onPick={props.commit}
      onDismiss={props.cancel}
    />
  ),
  { startsOnType: false, leavesOnTab: true },
);
```

`StatusMenu` is application code. Rules for it:

- It is open for as long as it is rendered; the grid decides when that is. Anchor it to `props.cellRef`.
- Enter, F2, double-click, and Alt/Option+ArrowDown open it. Set `startsOnType: true` only when the overlay handles typed input (a searchable list).
- Set `leavesOnTab: true` for pickers that are done once something is picked; leave it off for forms and dialogs whose fields Tab moves between.
- Set `pastesIntoGrid: true` for pickers with no text field of their own (a calendar).
- Portaled content does not inherit the grid's `--gt-*` variables, and its pointer events still bubble through React's tree to the grid. Stop `mousedown`, `click`, `dblclick`, and `contextmenu` on the panel. The cells kit's `useCellOverlay(cellRef, panelRef, { onDismiss })` handles positioning, theme variables, and outside-press dismissal for a `position: fixed` panel.
- Give the overlay an accessible name and move focus into it on mount. Keep a draft locally and call `commit` only on an explicit pick or Save.

## Let a display cell act

```tsx
import { useGigatableCellActions } from "./gigatable";

function ClearableCell({ value }: { value: string }) {
  const actions = useGigatableCellActions();
  return (
    <>
      {value}
      <button type="button" onClick={() => actions?.write(null)}>
        Clear
      </button>
    </>
  );
}
```

`useGigatableCellActions()` returns `{ edit(trigger?, start?), write(value) }`, or `null` outside a Gigatable. `write` is recorded for undo like an edit and only applies to editable cells. It reads no grid state, so it causes no re-renders.

## Optional cells kit

`npx gigatable add cells` copies dependency-free source into `<gigatable folder>/cells` (it requires a v2 install and refuses a 1.x one). Import from that local barrel:

- Editors: `selectEditor`, `dateEditor`, `numberCellEditor`, `popoverEditor`, `dialogEditor`
- Displays: `BadgeCell`, `ProgressCell`, `CellTrigger`
- Parsers: `parseSelectValue(options)`, `parseIsoDateValue`, `parseNumberCellValue(min?, max?)`
- Helpers and types: `useCellOverlay`, `CellOption`, `CellTone`, `CellLabel`

```tsx
import type { GigatableColumnDef } from "./gigatable";
import {
  BadgeCell,
  CellTrigger,
  dateEditor,
  dialogEditor,
  numberCellEditor,
  parseIsoDateValue,
  parseNumberCellValue,
  parseSelectValue,
  ProgressCell,
  selectEditor,
  type CellOption,
} from "./gigatable/cells";

type Status = "new" | "resolved";
type Ticket = {
  id: string;
  status: Status;
  due: string | null;
  progress: number | null;
  summary: string;
};

const statusOptions: ReadonlyArray<CellOption<Status>> = [
  { value: "new", label: "New" },
  { value: "resolved", label: "Resolved" },
];

const columns: GigatableColumnDef<Ticket>[] = [
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <BadgeCell label={row.original.status} tone="info" />,
    editor: selectEditor<Ticket, Status>({
      options: statusOptions,
      ariaLabel: "Status",
    }),
    parseValue: parseSelectValue(statusOptions),
    getClearedValue: () => "new",
  },
  {
    accessorKey: "due",
    header: "Due",
    editor: dateEditor<Ticket>({
      ariaLabel: (row) => `Due date for ${row.id}`,
    }),
    parseValue: parseIsoDateValue,
  },
  {
    accessorKey: "progress",
    header: "Progress",
    cell: ({ row }) => (
      <ProgressCell
        value={row.original.progress ?? 0}
        label={`Progress for ${row.id}`}
      />
    ),
    editor: numberCellEditor<Ticket>({
      ariaLabel: "Progress",
      min: 0,
      max: 100,
      variant: "range",
      suffix: "%",
    }),
    parseValue: parseNumberCellValue(0, 100),
  },
  {
    accessorKey: "summary",
    header: "Summary",
    cell: () => <CellTrigger variant="button">Edit</CellTrigger>,
    editor: dialogEditor<Ticket, string>({
      title: (_value, row) => `Ticket ${row.id}`,
      renderEditor: ({ value, onChange }) => (
        <textarea
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      ),
    }),
  },
];
```

Notes: generics are `<TData, TValue>` in that order. `dateEditor` stores ISO `YYYY-MM-DD` strings and accepts `min`/`max`. `popoverEditor({ ariaLabel, renderEditor, details?, contentClassName? })` and `dialogEditor({ title, description?, renderEditor })` hand `renderEditor` a typed draft as `{ value, onChange }` and commit on their own Save action. `CellTrigger` is a display, not a control: the grid opens the editor. Pair every kit editor with a matching `parseValue` so paste stays inside the column's type.

## Keep virtualized rendering inexpensive

Memoize value-only components and pass stable primitives. Avoid global listeners, data fetching, per-cell store subscriptions, and large allocations in cell render paths. Add document or window listeners only while an editor is open and remove them in cleanup. Never assume a cell DOM node stays mounted after scrolling, sorting, filtering, or data replacement.

## Decide whether to adapt or create

Use the optional kit when its source is a close behavioral match; copy and adapt it as application source. Create an application editor when domain rules, design-system primitives, validation, or accessibility behavior differ. Either way the `GridEditor` contract and `onCellsChange` remain the integration boundary.
