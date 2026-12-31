import { describe, expect, it } from "vitest";
import type { CellChange } from "../features/grid-shared";
import { applyCellChanges } from "../gigatable-kit";
import {
  computeRowState,
  createRowInteractionAtom,
  IDLE_ROW_STATE,
} from "../grid/row-state";
import { buildPeople, createHarness, type Person } from "./harness";

const change = (
  rowIndex: number,
  columnId: string,
  newValue: unknown,
): CellChange<Person> => ({
  rowId: `p${rowIndex + 1}`,
  rowIndex,
  columnId,
  oldValue: undefined,
  newValue,
  row: buildPeople()[rowIndex] ?? buildPeople()[0],
});

describe("applyCellChanges", () => {
  it("copies only the rows it writes, once each", () => {
    const data = buildPeople();
    const next = applyCellChanges(data, [
      change(1, "name", "B"),
      change(1, "age", 50),
      change(4, "city", "Celje"),
    ]);

    expect(next).not.toBe(data);
    expect(next[0]).toBe(data[0]);
    expect(next[1]).toEqual({ ...data[1], name: "B", age: 50 });
    expect(next[4].city).toBe("Celje");
    expect(data[1].name).toBe("Name 2");
  });

  it("ignores changes that point outside the data", () => {
    const data = buildPeople(2);

    expect(
      applyCellChanges(data, [change(5, "name", "x"), change(-1, "name", "y")]),
    ).toEqual(data);
  });
});

describe("row interaction state", () => {
  const rowState = (
    harness: ReturnType<typeof createHarness>,
    rowIndex: number,
  ) => {
    const { table } = harness;
    const row = table.getRowModel().rows[rowIndex];
    return computeRowState({
      table,
      state: createRowInteractionAtom(table).get(),
      fillMode: "both",
      row,
      rowIndex,
      columns: table.getGridColumns(),
      isFallbackTabStop: false,
    });
  };

  it("hands every untouched row the same idle object", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p2", "name");

    // Identity matters: rows compare their slice shallowly and skip rendering when it is unchanged.
    expect(rowState(harness, 0)).toBe(IDLE_ROW_STATE);
    expect(rowState(harness, 4)).toBe(IDLE_ROW_STATE);
  });

  it("describes the active row, its range and its fill handle", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p2", "name");
    harness.table.extendCellSelectionTo("p3", "city");

    expect(rowState(harness, 1)).toMatchObject({
      activeColumnId: "name",
      tabStopColumnId: "name",
      rangeMin: 1,
      rangeMax: 3,
      fillHandleColumn: -1,
    });
    // The handle sits on the last row of the range, in the anchor's column.
    expect(rowState(harness, 2)).toMatchObject({
      activeColumnId: null,
      rangeMin: 1,
      rangeMax: 3,
      fillHandleColumn: 1,
    });
  });

  it("marks the editing cell and hides the fill handle meanwhile", () => {
    const harness = createHarness();
    harness.table.selectGridCell("p1", "name");
    harness.table.startCellEditing("p1", "name", "enter");

    expect(rowState(harness, 0)).toMatchObject({
      editingColumnId: "name",
      editingSession: harness.table.getEditingCell()!.session,
      fillHandleColumn: -1,
    });
  });
});
