import { describe, expect, it } from "vitest";
import { isSameCellValue } from "../features/grid-editing-feature";
import { buildPeople, createHarness } from "./harness";

describe("grid editing", () => {
  it("opens an editor only on editable cells", () => {
    const { table } = createHarness();

    expect(table.startCellEditing("p1", "id", "enter")).toBe(false);
    expect(table.getEditingCell()).toBeNull();
    expect(
      table.startCellEditing("p1", "name", "type", { initialInput: "x" }),
    ).toBe(true);
    expect(table.getEditingCell()).toMatchObject({
      rowId: "p1",
      columnId: "name",
      initialInput: "x",
      trigger: "type",
    });
  });

  it("honours per-row editability", () => {
    const harness = createHarness({
      defaultColumn: { canEditCell: (row) => row.id !== "p2" },
    });

    expect(harness.table.startCellEditing("p2", "name", "enter")).toBe(false);
    expect(harness.table.startCellEditing("p3", "name", "enter")).toBe(true);
  });

  it("commits one change, moves and closes the editor", () => {
    const harness = createHarness();
    const { table } = harness;
    table.selectGridCell("p1", "name");
    table.startCellEditing("p1", "name", "enter");
    const { session } = table.getEditingCell()!;
    table.commitCellEdit(session, "Ada", "down");

    expect(harness.cell("p1", "name")).toBe("Ada");
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0].info.source).toBe("edit");
    expect(harness.calls[0].changes).toEqual([
      expect.objectContaining({
        rowId: "p1",
        rowIndex: 0,
        columnId: "name",
        oldValue: "Name 1",
        newValue: "Ada",
      }),
    ]);
    expect(table.getEditingCell()).toBeNull();
    expect(table.getActiveCell()).toEqual({ rowId: "p2", columnId: "name" });
  });

  it("reports nothing when the value did not change", () => {
    const harness = createHarness();
    harness.table.startCellEditing("p1", "name", "enter");
    harness.table.commitCellEdit(
      harness.table.getEditingCell()!.session,
      "Name 1",
    );

    expect(harness.calls).toHaveLength(0);
    expect(harness.table.getEditingCell()).toBeNull();
  });

  it("ignores a commit or cancel from a session that is no longer open", () => {
    const harness = createHarness();
    const { table } = harness;
    table.startCellEditing("p1", "name", "enter");
    const stale = table.getEditingCell()!.session;
    table.cancelCellEdit(stale);
    table.startCellEditing("p2", "name", "enter");
    table.commitCellEdit(stale, "late");
    table.cancelCellEdit(stale);

    expect(harness.calls).toHaveLength(0);
    expect(table.getEditingCell()).toMatchObject({ rowId: "p2" });
  });

  it("writes cells in one batch and skips read-only and unchanged ones", () => {
    const harness = createHarness();
    const changes = harness.table.writeCells(
      [
        { rowId: "p1", columnId: "name", value: "A" },
        { rowId: "p1", columnId: "id", value: "nope" },
        { rowId: "p2", columnId: "age", value: 21 },
        { rowId: "p3", columnId: "age", value: 99 },
        { rowId: "missing", columnId: "name", value: "x" },
      ],
      "paste",
    );

    expect(
      changes.map((change) => `${change.rowId}.${change.columnId}`),
    ).toEqual(["p1.name", "p3.age"]);
    expect(harness.calls).toHaveLength(1);
    expect(harness.getData()[0].id).toBe("p1");
    expect(harness.cell("p3", "age")).toBe(99);
  });

  it("reports the data index of a row, not its sorted position", () => {
    const harness = createHarness();
    harness.table.setSorting([{ id: "age", desc: true }]);
    const [change] = harness.table.writeCells(
      [{ rowId: "p6", columnId: "name", value: "Last in data" }],
      "edit",
    );

    expect(harness.table.getRowModel().rows[0].id).toBe("p6");
    expect(change.rowIndex).toBe(5);
    expect(harness.getData()[5].name).toBe("Last in data");
  });

  it("keeps the identity of rows it did not touch", () => {
    const data = buildPeople();
    const harness = createHarness({ data });
    harness.table.writeCells(
      [{ rowId: "p2", columnId: "name", value: "B" }],
      "edit",
    );

    expect(harness.getData()[0]).toBe(data[0]);
    expect(harness.getData()[1]).not.toBe(data[1]);
    expect(data[1].name).toBe("Name 2");
  });

  it("compares cell values the way a grid needs", () => {
    expect(isSameCellValue("a", "a")).toBe(true);
    expect(isSameCellValue(null, undefined)).toBe(true);
    expect(isSameCellValue("", null)).toBe(true);
    expect(isSameCellValue(0, null)).toBe(false);
    // An API may return a number as text; writing the number back is not a change.
    expect(isSameCellValue(1, "1")).toBe(true);
    expect(isSameCellValue(1, 2)).toBe(false);
    expect(isSameCellValue("a", "b")).toBe(false);
  });
});
