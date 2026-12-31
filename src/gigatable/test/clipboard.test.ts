import { describe, expect, it } from "vitest";
import { getPasteArea } from "../features/grid-clipboard-feature";
import { parseTsv, serializeTsv } from "../tsv";
import { numberEditor } from "../gigatable-editors";
import { createHarness, personColumns, type Person } from "./harness";

describe("tsv", () => {
  it("round-trips tabs, quotes and line breaks", () => {
    const matrix = [
      ["plain", 'say "hi"', "two\nlines"],
      ["tab\there", "", "end"],
    ];

    expect(parseTsv(serializeTsv(matrix))).toEqual(matrix);
  });

  it("copies a single cell as its bare text", () => {
    expect(serializeTsv([["a\tb"]])).toBe("a\tb");
  });

  it("neutralises values a spreadsheet would run as a formula", () => {
    expect(serializeTsv([["=SUM(A1)", "-5", "-cmd"]])).toBe(
      "'=SUM(A1)\t-5\t'-cmd",
    );
  });

  it("parses the trailing line break Excel adds", () => {
    expect(parseTsv("a\tb\r\nc\td\r\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });
});

describe("grid clipboard", () => {
  it("copies the active range as TSV with column formatters", () => {
    const { table } = createHarness({
      columns: personColumns.map((column) =>
        "accessorKey" in column && column.accessorKey === "age"
          ? {
              ...column,
              formatCopyValue: (value: unknown) => `${String(value)} y`,
            }
          : column,
      ),
    });
    table.selectGridCell("p1", "name");
    table.extendCellSelectionTo("p2", "age");

    expect(table.copyCellSelection()).toBe("Name 1\t20 y\nName 2\t21 y");
  });

  it("returns null with nothing selected", () => {
    expect(createHarness().table.copyCellSelection()).toBeNull();
  });

  it("pastes a block from the active cell, parsing per column", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p2", "name");
    const changes = harness.table.pasteCellText("Ann\t31\nBob\tnot a number");

    expect(changes).toHaveLength(3);
    expect(harness.cell("p2", "name")).toBe("Ann");
    expect(harness.cell("p2", "age")).toBe(31);
    expect(harness.cell("p3", "name")).toBe("Bob");
    // Rejected by the column's parseValue: the cell keeps its value.
    expect(harness.cell("p3", "age")).toBe(22);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0].info.source).toBe("paste");
  });

  it("falls back to the editor's text parser when the column has no parseValue", () => {
    const harness = createHarness({
      columns: personColumns.map((column) =>
        "accessorKey" in column && column.accessorKey === "age"
          ? {
              accessorKey: "age",
              header: "Age",
              editor: numberEditor<Person>(),
            }
          : column,
      ),
    });
    harness.table.selectGridCell("p2", "age");
    harness.table.pasteCellText("41,5\nabc");

    expect(harness.cell("p2", "age")).toBe(41.5);
    // Not a number: rejected, as it is when typed.
    expect(harness.cell("p3", "age")).toBe(22);
  });

  it("clips a paste at the last row and column", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p6", "note");
    const changes = harness.table.pasteCellText("a\tb\nc\td");

    expect(changes).toHaveLength(1);
    expect(harness.cell("p6", "note")).toBe("a");
  });

  it("repeats a smaller block across a larger selection", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p1", "name");
    harness.table.extendCellSelectionTo("p4", "name");
    harness.table.pasteCellText("x\ny");

    expect(harness.getData().map((row) => row.name)).toEqual([
      "x",
      "y",
      "x",
      "y",
      "Name 5",
      "Name 6",
    ]);
  });

  it("sizes the paste area from the block and the selection", () => {
    const selection = {
      minRowIndex: 2,
      maxRowIndex: 5,
      minColumnIndex: 1,
      maxColumnIndex: 1,
    };

    expect(getPasteArea([["a"], ["b"]], selection)).toMatchObject({
      rowCount: 4,
      columnCount: 1,
    });
    expect(getPasteArea([["a", "b", "c"]], selection)).toMatchObject({
      rowCount: 4,
      columnCount: 3,
    });
  });

  it("skips read-only columns", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p1", "id");
    harness.table.pasteCellText("ID\tNew name");

    expect(harness.cell("p1", "id")).toBe("p1");
    expect(harness.cell("p1", "name")).toBe("New name");
  });

  it("does nothing while paste is disabled", () => {
    const harness = createHarness({ enableCellPaste: false });
    harness.table.selectGridCell("p1", "name");

    expect(harness.table.pasteCellText("x")).toEqual([]);
    expect(harness.calls).toHaveLength(0);
  });

  it("builds one batch parser per column for a multi-row paste", () => {
    let parsersBuilt = 0;
    const harness = createHarness({
      columns: personColumns.map((column) =>
        "accessorKey" in column && column.accessorKey === "city"
          ? {
              ...column,
              createPasteParser: () => {
                parsersBuilt += 1;
                return (text: string) => text.toUpperCase();
              },
            }
          : column,
      ),
    });
    harness.table.selectGridCell("p1", "city");
    harness.table.pasteCellText("a\nb\nc");

    expect(parsersBuilt).toBe(1);
    expect(
      harness
        .getData()
        .slice(0, 3)
        .map((row) => row.city),
    ).toEqual(["A", "B", "C"]);
  });

  it("clears editable cells, with the column's cleared value when it has one", () => {
    const harness = createHarness({
      columns: personColumns.map((column) =>
        "accessorKey" in column && column.accessorKey === "city"
          ? { ...column, getClearedValue: () => "Unknown" }
          : column,
      ),
    });
    harness.table.selectGridCell("p1", "id");
    harness.table.extendCellSelectionTo("p2", "city");
    const changes = harness.table.clearCellSelection();

    expect(changes).toHaveLength(6);
    expect(harness.getData()[0]).toMatchObject({
      id: "p1",
      name: null,
      age: null,
      city: "Unknown",
    });
    expect(harness.calls[0].info.source).toBe("clear");
  });
});
