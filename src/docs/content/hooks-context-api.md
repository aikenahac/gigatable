---
title: "Hooks & Helpers"
description: "Reference useGigatableCellActions, useGigatableContext, applyCellChanges, the TSV helpers, isEditableElement, and reading grid state with useSelector and table atoms."
summary: "Reference cell actions, context, applyCellChanges, TSV helpers, and state subscriptions."
seoTitle: "Gigatable Hooks and Helpers API | React Grid Docs"
seoDescription: "Reference useGigatableCellActions, useGigatableContext, applyCellChanges, the TSV helpers, isEditableElement, and reading grid state with useSelector and table atoms."
section: "reference"
sectionTitle: "Reference"
keywords:
  [
    "hooks",
    "useGigatableCellActions",
    "applyCellChanges",
    "parseTsv",
    "serializeTsv",
    "useSelector",
    "atoms",
  ]
audience: "consumer"
---

# Hooks & Helpers

Everything here is exported from the local `./gigatable` barrel. The hook that creates the table has its own page: [`useGigatable`](/docs/use-gigatable-api/).

## `applyCellChanges(data, changes)`

```ts
function applyCellChanges<TData>(
  data: ReadonlyArray<TData>,
  changes: ReadonlyArray<CellChange<TData>>,
): TData[];
```

Applies a batch from `onCellsChange` to your rows immutably. Each change writes `newValue` under `columnId` on the row at `rowIndex`. Rows that did not change keep their identity, so only the edited rows re-render. Changes whose `rowIndex` is outside the array are skipped.

```tsx
const onCellsChange = useCallback((changes: CellChange<Person>[]) => {
  setData((rows) => applyCellChanges(rows, changes));
}, []);
```

It assumes the column id is the property name, which holds for `accessorKey` columns on flat rows. For nested accessors, `accessorFn` columns or a store that is not an array, apply the changes yourself:

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Order>[], info: CellChangeInfo) => {
    setData((rows) => {
      const next = rows.slice();
      for (const change of changes) {
        if (change.columnId === "customerName") {
          const row = next[change.rowIndex];
          next[change.rowIndex] = {
            ...row,
            customer: { ...row.customer, name: String(change.newValue ?? "") },
          };
        }
      }
      return applyCellChanges(
        next,
        changes.filter((change) => change.columnId !== "customerName"),
      );
    });
    if (info.source !== "undo" && info.source !== "redo") {
      void saveChanges(changes);
    }
  },
  [],
);
```

## `useGigatableCellActions()`

```ts
function useGigatableCellActions(): GigatableCellActions | null;

interface GigatableCellActions {
  edit: (trigger?: GridEditTrigger, start?: GridEditStart) => void;
  write: (value: unknown) => void;
}
```

Actions for the cell being rendered, for `cell` renderers with their own controls.

| Action                   | Description                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `edit(trigger?, start?)` | Opens the column's editor. `trigger` defaults to `"api"`                             |
| `write(value)`           | Writes the value without opening the editor, as an `"edit"` change recorded for undo |

The hook returns `null` outside a grid cell, so the component can render elsewhere. It reads no grid state and causes no re-renders. Both actions respect editability: they do nothing on a cell without an `editor` or one that `canEditCell` rejects.

```tsx
import { useGigatableCellActions } from "./gigatable";

function NoteCell({ note }: { note: string }) {
  const actions = useGigatableCellActions();
  return (
    <span className="flex w-full items-center justify-between gap-2">
      <span className="truncate">{note}</span>
      {note ? (
        <button
          type="button"
          aria-label="Clear note"
          onClick={() => actions?.write("")}
        >
          ×
        </button>
      ) : (
        <button type="button" onClick={() => actions?.edit()}>
          Add
        </button>
      )}
    </span>
  );
}
```

## `useGigatableContext<TData, TSelected>()`

Returns the table provided by the nearest `<table.AppTable>`: the same instance `useGigatable` returned, with the grid APIs and components. Use it in toolbars and other components rendered inside `AppTable` instead of passing `table` down.

```tsx
import { useGigatableContext } from "./gigatable";

function ClearHistoryButton() {
  const table = useGigatableContext<Person>();
  return (
    <button onClick={() => table.clearCellHistory()}>Forget history</button>
  );
}
```

Like `useGigatable` without a selector, it does not subscribe the component to state.

## Reading State

Table state lives in a TanStack Store. Each slice has an atom at `table.atoms.<slice>`, and `table.store` holds the whole state. Subscribe where the value is drawn with `useSelector` from `@tanstack/react-store`.

```tsx
import { useSelector } from "@tanstack/react-store";
import type { GigatableTable } from "./gigatable";

function UndoButton({ table }: { table: GigatableTable<Person> }) {
  const canUndo = useSelector(
    table.atoms.gridHistory,
    (history) => history.past.length > 0,
  );
  return (
    <button disabled={!canUndo} onClick={() => table.undoCellChanges()}>
      Undo
    </button>
  );
}
```

Only `UndoButton` re-renders when the history changes. Selecting several values at once needs a shallow comparison:

```tsx
import { shallow, useSelector } from "@tanstack/react-store";

const { sorting, columnVisibility } = useSelector(
  table.store,
  (state) => ({
    sorting: state.sorting,
    columnVisibility: state.columnVisibility,
  }),
  { compare: shallow },
);
```

| Atom                                                      | Value                                                  |
| --------------------------------------------------------- | ------------------------------------------------------ |
| `table.atoms.cellSelection`                               | The selected range, as TanStack `CellSelectionRange[]` |
| `table.atoms.gridEditing`                                 | `GridEditingState \| null`                             |
| `table.atoms.gridHistory`                                 | `GridHistoryState`                                     |
| `table.atoms.gridFill`                                    | The fill drag in progress, or `null`                   |
| `table.atoms.columnSizing`, `sorting`, `columnPinning`, … | TanStack's own slices                                  |

For a one-off read in an event handler, call `atom.get()` or a table getter such as `table.getActiveCell()`; neither subscribes. `<table.Subscribe>` is the component form of the same subscription; see the [Grid API](/docs/gigatable-api/).

> [!TIP]
> Subscribing a large component to `cellSelection` re-renders it on every arrow key. Put the subscription in the smallest component that shows the value, such as a status-bar label.

## TSV Helpers

The clipboard format is tab-separated text compatible with Excel and Google Sheets. The two functions the grid uses are exported for your own import and export features.

### `parseTsv(text)`

```ts
function parseTsv(text: string): string[][];
```

Parses TSV into rows of cell texts. It understands quoted fields with embedded tabs, newlines and doubled quotes, drops `\r`, and ignores one trailing newline. The result always has at least one row.

```ts
parseTsv('a\tb\n"line 1\nline 2"\tc');
// [["a", "b"], ["line 1\nline 2", "c"]]
```

### `serializeTsv(matrix)`

```ts
function serializeTsv(matrix: string[][]): string;
```

Serializes rows of cell texts. Fields containing a tab, newline or quote are quoted. Values a spreadsheet would run as a formula, those starting with `=`, `+`, `@`, or `-` not followed by a digit, are prefixed with an apostrophe. A single cell is returned as its plain text without quoting or prefix.

```ts
serializeTsv([
  ["Name", "Formula"],
  ["Ada", "=SUM(A1:A2)"],
]);
// "Name\tFormula\nAda\t'=SUM(A1:A2)"
```

To paste text you produced yourself, hand it to the table:

```ts
table.pasteCellText(serializeTsv(matrix));
```

## `isEditableElement(element)`

```ts
function isEditableElement(element: Element | null): boolean;
```

`true` for `<input>`, `<textarea>`, `<select>` and contenteditable elements. The grid uses it to leave keys and clipboard events to such elements. Use it for the same decision in page-level shortcuts:

```tsx
useEffect(() => {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "/" && !isEditableElement(document.activeElement)) {
      event.preventDefault();
      searchRef.current?.focus();
    }
  };
  document.addEventListener("keydown", onKeyDown);
  return () => document.removeEventListener("keydown", onKeyDown);
}, []);
```

## Other Exports

| Export                                                                                         | Where it is documented                   |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `useGigatable`, `createGigatableColumnHelper`, `gigatableFeatures`                             | [useGigatable](/docs/use-gigatable-api/) |
| `textEditor`, `numberEditor`, `overlayEditor`, `handleEditorKeyDown`, `gridCellInputClassName` | [Editors API](/docs/editors-api/)        |
| `themes`                                                                                       | [Theming](/docs/theming/)                |
| Types                                                                                          | [Exported Types](/docs/types/)           |
