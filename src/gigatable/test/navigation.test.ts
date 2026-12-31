import { describe, expect, it } from "vitest";
import { createHarness } from "./harness";

describe("grid navigation", () => {
  it("selects a cell and reports it as a one-cell range", () => {
    const { table } = createHarness();
    table.selectGridCell("p2", "city");

    expect(table.getActiveCell()).toEqual({ rowId: "p2", columnId: "city" });
    expect(table.getActiveCellBounds()).toEqual({
      minRowIndex: 1,
      maxRowIndex: 1,
      minColumnIndex: 3,
      maxColumnIndex: 3,
    });
    expect(table.getIsCellInActiveRange("p2", "city")).toBe(true);
    expect(table.getIsCellInActiveRange("p3", "city")).toBe(false);
  });

  it("moves with the arrows and stops at the edges", () => {
    const { table } = createHarness();
    table.selectGridCell("p1", "id");

    expect(table.moveActiveCell("up")).toBe(false);
    expect(table.moveActiveCell("left")).toBe(false);
    expect(table.moveActiveCell("down")).toBe(true);
    expect(table.moveActiveCell("right")).toBe(true);
    expect(table.getActiveCell()).toEqual({ rowId: "p2", columnId: "name" });
  });

  it("jumps to the last row and column", () => {
    const { table } = createHarness();
    table.selectGridCell("p1", "id");
    table.moveActiveCell("down", { jump: true });
    table.moveActiveCell("right", { jump: true });

    expect(table.getActiveCell()).toEqual({ rowId: "p6", columnId: "note" });
    expect(table.moveActiveCell("right")).toBe(false);
  });

  it("extends a range from the anchor and collapses it again", () => {
    const { table } = createHarness();
    table.selectGridCell("p2", "name");
    table.moveActiveCell("down", { extend: true });
    table.moveActiveCell("right", { extend: true });

    // The anchor stays the active cell; only the focus end moves.
    expect(table.getActiveCell()).toEqual({ rowId: "p2", columnId: "name" });
    expect(table.getActiveCellBounds()).toEqual({
      minRowIndex: 1,
      maxRowIndex: 2,
      minColumnIndex: 1,
      maxColumnIndex: 2,
    });
    expect(table.collapseCellSelection()).toBe(true);
    expect(table.getActiveCellBounds()).toMatchObject({
      minRowIndex: 1,
      maxRowIndex: 1,
    });
    expect(table.collapseCellSelection()).toBe(false);
  });

  it("extends to a cell picked with the pointer", () => {
    const { table } = createHarness();
    table.selectGridCell("p1", "name");
    table.extendCellSelectionTo("p4", "city");

    expect(table.getActiveCellBounds()).toEqual({
      minRowIndex: 0,
      maxRowIndex: 3,
      minColumnIndex: 1,
      maxColumnIndex: 3,
    });
  });

  it("keeps a range inside one column in column mode", () => {
    const { table } = createHarness({ gridSelectionMode: "column" });
    table.selectGridCell("p1", "name");
    table.extendCellSelectionTo("p3", "city");

    expect(table.getActiveCellBounds()).toEqual({
      minRowIndex: 0,
      maxRowIndex: 2,
      minColumnIndex: 1,
      maxColumnIndex: 1,
    });
  });

  it("never extends in cell mode", () => {
    const { table } = createHarness({ gridSelectionMode: "cell" });
    table.selectGridCell("p1", "name");
    table.moveActiveCell("down", { extend: true });

    expect(table.getActiveCell()).toEqual({ rowId: "p2", columnId: "name" });
    expect(table.getActiveCellBounds()).toMatchObject({
      minRowIndex: 1,
      maxRowIndex: 1,
    });
  });

  it("indexes rows in the order they are drawn, also when sorted", () => {
    const { table } = createHarness();
    expect(table.getGridRowIndexes().get("p3")).toBe(2);
    expect(table.getGridColumnIndexes().get("city")).toBe(3);

    table.setSorting([{ id: "age", desc: true }]);

    expect(table.getGridRowIndexes().get("p6")).toBe(0);
    expect(table.getGridRowIndexes().get("p1")).toBe(5);
    table.selectGridCell("p6", "name");
    table.moveActiveCell("down");
    expect(table.getActiveCell()).toEqual({ rowId: "p5", columnId: "name" });
  });

  it("skips hidden columns", () => {
    const { table } = createHarness();
    table.setColumnVisibility({ age: false });
    table.selectGridCell("p1", "name");
    table.moveActiveCell("right");

    expect(table.getActiveCell()).toEqual({ rowId: "p1", columnId: "city" });
  });
});
