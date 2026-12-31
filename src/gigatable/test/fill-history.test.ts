import { describe, expect, it } from "vitest";
import { createHarness, personColumns } from "./harness";

const names = (harness: ReturnType<typeof createHarness>) =>
  harness.getData().map((row) => row.name);

describe("grid fill", () => {
  it("fills down from the selection and reports one batch", () => {
    const harness = createHarness();
    const { table } = harness;
    table.selectGridCell("p1", "name");

    expect(table.startCellFill()).toBe(true);
    table.updateCellFill(3, 1);
    expect(table.getCellFillValue()).toBe("Name 1");
    table.endCellFill();

    expect(names(harness)).toEqual([
      "Name 1",
      "Name 1",
      "Name 1",
      "Name 1",
      "Name 5",
      "Name 6",
    ]);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0].info.source).toBe("fill");
    expect(table.atoms.gridFill.get()).toBeNull();
  });

  it("fills up as well as down", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p4", "name");
    harness.table.startCellFill();
    harness.table.updateCellFill(1, 1);
    harness.table.endCellFill();

    expect(names(harness)).toEqual([
      "Name 1",
      "Name 4",
      "Name 4",
      "Name 4",
      "Name 5",
      "Name 6",
    ]);
  });

  it("fills across columns with the source value", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p1", "city");
    harness.table.startCellFill();
    harness.table.updateCellFill(0, 4);
    harness.table.endCellFill();

    expect(harness.cell("p1", "note")).toBe("Ljubljana");
  });

  it("locks to the direction the drag started in", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p1", "name");
    harness.table.startCellFill();
    harness.table.updateCellFill(2, 1);
    harness.table.updateCellFill(2, 3);

    expect(harness.table.atoms.gridFill.get()).toMatchObject({
      direction: "vertical",
    });
    harness.table.endCellFill();
    expect(harness.cell("p1", "city")).toBe("Ljubljana");
    expect(harness.cell("p3", "name")).toBe("Name 1");
  });

  it("stays vertical in vertical mode", () => {
    const harness = createHarness({ cellFillMode: "vertical" });
    harness.table.selectGridCell("p1", "city");
    harness.table.startCellFill();
    harness.table.updateCellFill(0, 4);
    harness.table.endCellFill();

    expect(harness.cell("p1", "note")).toBe("note 1");
    expect(harness.calls).toHaveLength(0);
  });

  it("does not start when fill is off or the column opts out", () => {
    const off = createHarness({ cellFillMode: "none" });
    off.table.selectGridCell("p1", "name");
    expect(off.table.startCellFill()).toBe(false);

    const optedOut = createHarness({
      columns: personColumns.map((column) =>
        "accessorKey" in column && column.accessorKey === "name"
          ? { ...column, enableCellFill: false }
          : column,
      ),
    });
    optedOut.table.selectGridCell("p1", "name");
    expect(optedOut.table.getCanFillColumn("name")).toBe(false);
    expect(optedOut.table.startCellFill()).toBe(false);
  });
});

describe("grid history", () => {
  it("undoes and redoes a batch through onCellsChange", () => {
    const harness = createHarness();
    const { table } = harness;
    table.selectGridCell("p1", "name");
    table.pasteCellText("a\nb");

    expect(table.getCanUndoCellChanges()).toBe(true);
    expect(table.getCanRedoCellChanges()).toBe(false);

    table.undoCellChanges();
    expect(names(harness).slice(0, 2)).toEqual(["Name 1", "Name 2"]);
    expect(harness.calls[1].info.source).toBe("undo");
    expect(table.getCanRedoCellChanges()).toBe(true);

    table.redoCellChanges();
    expect(names(harness).slice(0, 2)).toEqual(["a", "b"]);
    expect(harness.calls[2].info.source).toBe("redo");
  });

  it("drops the redo stack on a new change", () => {
    const harness = createHarness();
    harness.table.writeCells(
      [{ rowId: "p1", columnId: "name", value: "a" }],
      "edit",
    );
    harness.table.undoCellChanges();
    harness.table.writeCells(
      [{ rowId: "p1", columnId: "name", value: "b" }],
      "edit",
    );

    expect(harness.table.getCanRedoCellChanges()).toBe(false);
  });

  it("keeps at most gridHistoryLimit steps", () => {
    const harness = createHarness({ gridHistoryLimit: 2 });
    for (const value of ["a", "b", "c"]) {
      harness.table.writeCells(
        [{ rowId: "p1", columnId: "name", value }],
        "edit",
      );
    }
    harness.table.undoCellChanges();
    harness.table.undoCellChanges();
    harness.table.undoCellChanges();

    expect(harness.cell("p1", "name")).toBe("a");
  });

  it("records nothing with a limit of zero", () => {
    const harness = createHarness({ gridHistoryLimit: 0 });
    harness.table.writeCells(
      [{ rowId: "p1", columnId: "name", value: "a" }],
      "edit",
    );

    expect(harness.table.getCanUndoCellChanges()).toBe(false);
  });

  it("survives a refetch, and skips cells that changed underneath it", () => {
    const harness = createHarness();
    harness.table.writeCells(
      [
        { rowId: "p1", columnId: "name", value: "mine 1" },
        { rowId: "p2", columnId: "name", value: "mine 2" },
      ],
      "edit",
    );
    // A refetch returns new row objects; someone else changed p2 in the meantime.
    harness.setData(
      harness
        .getData()
        .map((row) =>
          row.id === "p2" ? { ...row, name: "theirs" } : { ...row },
        ),
    );
    harness.table.undoCellChanges();

    expect(harness.cell("p1", "name")).toBe("Name 1");
    expect(harness.cell("p2", "name")).toBe("theirs");
  });

  it("forgets everything on clearCellHistory", () => {
    const harness = createHarness();
    harness.table.writeCells(
      [{ rowId: "p1", columnId: "name", value: "a" }],
      "edit",
    );
    harness.table.undoCellChanges();
    harness.table.clearCellHistory();

    expect(harness.table.getCanUndoCellChanges()).toBe(false);
    expect(harness.table.getCanRedoCellChanges()).toBe(false);
  });
});
