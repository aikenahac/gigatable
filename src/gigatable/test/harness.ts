import { batch, createAtom } from "@tanstack/react-store";
import { constructTable, type TableOptions } from "@tanstack/react-table";
import { numberEditor, textEditor } from "../gigatable-editors";
import {
  gigatableFeatures,
  type GigatableColumnDef,
  type GigatableFeatures,
  type GigatableTable,
} from "../gigatable-features";
import { applyCellChanges } from "../gigatable-kit";
import type { CellChange, CellChangeInfo } from "../features/grid-shared";

export interface Person extends Record<string, unknown> {
  id: string;
  name: string;
  age: number | null;
  city: string;
  note: string;
}

export const buildPeople = (count = 6): Array<Person> =>
  Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Name ${index + 1}`,
    age: 20 + index,
    city: index % 2 === 0 ? "Ljubljana" : "Maribor",
    note: `note ${index + 1}`,
  }));

export const personColumns: Array<GigatableColumnDef<Person>> = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Name", editor: textEditor<Person>() },
  {
    accessorKey: "age",
    header: "Age",
    editor: numberEditor<Person>(),
    parseValue: (text) => {
      if (text.trim() === "") return null;
      const age = Number(text);
      return Number.isFinite(age) ? age : undefined;
    },
  },
  { accessorKey: "city", header: "City", editor: textEditor<Person>() },
  { accessorKey: "note", header: "Note", editor: textEditor<Person>() },
];

/**
 * TanStack Store bindings for a table outside React — what `@tanstack/table-core/store-reactivity-bindings` ships,
 * built from the store package this project already depends on.
 */
const storeReactivity: GigatableTable<Person>["_reactivity"] = {
  createOptionsStore: true,
  wrapExternalAtoms: false,
  addSubscription: () => {
    throw new Error("Not supported outside a framework adapter");
  },
  unmount: () => {
    throw new Error("Not supported outside a framework adapter");
  },
  batch,
  schedule: (fn) => queueMicrotask(fn),
  untrack: (fn) => fn(),
  createReadonlyAtom: (fn, options) =>
    createAtom(() => fn(), { compare: options?.compare }),
  createWritableAtom: (value, options) =>
    createAtom(value, { compare: options?.compare }),
};

type HarnessOptions = Partial<
  Omit<TableOptions<GigatableFeatures, Person>, "features" | "data">
> & { data?: Array<Person> };

export interface Harness {
  table: GigatableTable<Person>;
  /** Current rows, after every `onCellsChange` so far. */
  getData: () => Array<Person>;
  /** Every `onCellsChange` call, in order. */
  calls: Array<{ changes: Array<CellChange<Person>>; info: CellChangeInfo }>;
  /** Replaces the rows, as a refetch would. */
  setData: (data: Array<Person>) => void;
  cell: (rowId: string, columnId: keyof Person & string) => unknown;
}

/**
 * A Gigatable without React: the table instance with controlled data, wired the way a component would
 * (`onCellsChange` → `applyCellChanges` → new `data`).
 */
export const createHarness = ({
  data: initialData = buildPeople(),
  ...options
}: HarnessOptions = {}): Harness => {
  let data = initialData;
  const calls: Harness["calls"] = [];
  const table: GigatableTable<Person> = constructTable({
    // The reactivity bindings go first, as the React adapter orders them.
    features: Object.assign(
      { coreReactivityFeature: storeReactivity },
      gigatableFeatures,
    ),
    columns: personColumns,
    getRowId: (row: Person) => row.id,
    enableCellPaste: true,
    enableCellClear: true,
    cellFillMode: "both",
    // The flash runs on timers and animation frames, which a node test has no use for.
    flashWrittenCells: false,
    ...options,
    data,
    onCellsChange: (changes, info) => {
      calls.push({ changes, info });
      setData(applyCellChanges(data, changes));
      options.onCellsChange?.(changes, info);
    },
  });
  function setData(next: Array<Person>): void {
    data = next;
    table.setOptions((previous) => ({ ...previous, data: next }));
  }
  return {
    table,
    getData: () => data,
    calls,
    setData,
    cell: (rowId, columnId) => data.find((row) => row.id === rowId)?.[columnId],
  };
};
