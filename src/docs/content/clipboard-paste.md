---
title: "Clipboard & Paste"
description: "Copy, cut and paste rectangular TSV ranges between Gigatable, Excel and Google Sheets with per-column parsing, paste-repeat and change batches."
summary: "Copy TSV ranges, parse pasted values, and handle paste changes."
seoTitle: "Excel-Compatible Copy and Paste | Gigatable"
seoDescription: "Copy, cut and paste rectangular TSV ranges between Gigatable, Excel and Google Sheets with per-column parsing, paste-repeat and change batches."
section: "guides"
sectionTitle: "Guides"
keywords: ["clipboard", "copy", "paste", "tsv", "parseValue", "enableCellPaste"]
audience: "consumer"
---

# Clipboard & Paste

If clipboard behavior is part of a broader grid decision, see the [React data grid comparison guide](/compare/) for feature and licensing tradeoffs.

Gigatable copies and pastes tab-separated values so selections round-trip through Excel, Google Sheets, and text editors.

Want the interaction model and a live example first? See [React Data Grid with Excel Copy and Paste](/features/excel-copy-paste/), then use this guide for the implementation details.

## Enable Clipboard Workflows

Copy always works. Paste and clearing are table options, and pasted values reach you through `onCellsChange`.

```tsx
const table = useGigatable({
  columns,
  data,
  getRowId,
  onCellsChange,
  enableCellPaste: true,
  enableCellClear: true,
});
```

| Input       | Needs             | Result                                                 |
| ----------- | ----------------- | ------------------------------------------------------ |
| Ctrl/Cmd+C  | —                 | Copies the selected rectangle                          |
| Ctrl/Cmd+X  | `enableCellClear` | Copies, then clears; without the option it only copies |
| Ctrl/Cmd+V  | `enableCellPaste` | Pastes at the selection                                |
| Right-click | —                 | Menu with Copy, and Paste when paste is enabled        |

## Copy Behavior

Copy serializes the selected rectangle in rendered row and column order. Newlines separate rows and tabs separate columns. Fields containing tabs, newlines or quotes are quoted, and a value a spreadsheet would run as a formula (starting with `=`, `+`, `@`, or `-` not followed by a digit) is prefixed with an apostrophe. A single cell is copied as its plain text.

By default a value is copied as `String(value ?? "")`. Change that per column:

```tsx
{
  accessorKey: "price",
  header: "Price",
  editor: numberEditor(),
  formatCopyValue: (value) =>
    typeof value === "number" ? value.toFixed(2) : "",
}
```

## Parse Pasted Values

Clipboard values are strings. `parseValue` converts them per column, exactly as it does for typed text. Return `undefined` to reject a value: that cell is skipped and the rest of the paste continues.

```tsx
{
  accessorKey: "score",
  header: "Score",
  editor: numberEditor(),
  parseValue: (text) => {
    if (text.trim() === "") return null;
    const score = Number(text.replace(",", "."));
    return Number.isFinite(score) ? score : undefined;
  },
}
```

Without `parseValue`, a paste falls back to the editor's own text parser, as typing does: a `numberEditor()` column stores numbers. A column with neither stores the pasted text as it is, so give non-text columns with picker editors a `parseValue`.

When parsing needs a lookup, `createPasteParser` builds one parser per multi-row paste, so the lookup is prepared once instead of once per cell:

```tsx
{
  accessorKey: "ownerId",
  header: "Owner",
  editor: textEditor(),
  createPasteParser: () => {
    const idByName = new Map(
      owners.map((owner) => [owner.name.toLowerCase(), owner.id]),
    );
    return (text) => idByName.get(text.trim().toLowerCase());
  },
}
```

Single-row pastes and typed edits use `parseValue`, so a column with `createPasteParser` normally declares both.

## Where a Paste Lands

A paste starts at the top-left of the selection and advances across the rendered columns.

`cellPasteMode` decides what happens when the grid's own last copy is pasted back:

| Mode             | Behavior                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `"column-aware"` | The copy goes back into the columns it came from, whatever column is active. The default. |
| `"sequential"`   | Always paste positionally from the top-left cell of the selection                         |

Text from another application always pastes positionally.

## Repeat Into a Selected Range

When the selected range is larger than the clipboard block, the block repeats to fill it, as in Excel. A `1 × 1` value fills every editable cell in the selection; a multi-cell block repeats by row and column.

## Handle the Changes

A paste arrives as one batch with `info.source === "paste"`:

```tsx
const onCellsChange = useCallback(
  (changes: CellChange<Row>[], info: CellChangeInfo) => {
    setData((rows) => applyCellChanges(rows, changes));
    if (info.source === "paste") {
      console.info(`${changes.length} cells pasted`, changes);
    }
  },
  [],
);
```

Each `CellChange` includes `rowId`, `rowIndex`, `columnId`, `oldValue`, `newValue` and `row`. After a paste the written block is selected and briefly tinted; turn the tint off with `flashWrittenCells: false`.

## Programmatic Clipboard

```tsx
const tsv = table.copyCellSelection(); // TSV of the active range, or null
const changes = table.pasteCellText("Ada\t91\nGrace\t88"); // pastes at the selection
```

`pasteCellText` respects `enableCellPaste` and returns the changes it made. `parseTsv` and `serializeTsv` are exported for working with the same format yourself.

The context menu's Paste reads the system clipboard, which browsers can block and which needs a secure (HTTPS) page. Handle that with the grid's `onClipboardError` prop; Ctrl/Cmd+V keeps working either way.

```tsx
<table.Grid
  aria-label="Scores"
  onClipboardError={(error) => console.warn("Clipboard blocked", error)}
/>
```

## Boundaries and History

- Values beyond the last row or column are ignored.
- Columns without an `editor`, and cells rejected by `canEditCell`, remain unchanged.
- Cells whose value would not change are left out of the batch; a paste that changes nothing does not call `onCellsChange`.
- The entire paste is a single undo step.

> [!TIP]
> Validate domain-specific values in `parseValue` rather than filtering inside `onCellsChange`; the parser controls what reaches the batch, the undo history and your data.
