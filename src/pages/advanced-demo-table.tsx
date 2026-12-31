import { useSelector } from "@tanstack/react-store";
import type { ColumnSizingState } from "@tanstack/react-table";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  applyCellChanges,
  themes,
  useGigatable,
  type CellChange,
  type GigatableColumnDef,
  type GigatableRowComponentProps,
  type GigatableTable,
} from "../gigatable";
import {
  BadgeCell,
  dateEditor,
  numberCellEditor,
  parseNumberCellValue,
  parseSelectValue,
  ProgressCell,
  selectEditor,
  type CellOption,
  type CellTone,
} from "../gigatable/cells";
import { parseDemoDate } from "./demo-editor-utils";

type ProductionStage =
  | "Queued"
  | "Setup"
  | "Running"
  | "Quality check"
  | "Complete";

interface WorkOrder extends Record<string, unknown> {
  workOrderId: string;
  product: string;
  line: string;
  stage: ProductionStage;
  quantity: number;
  startDate: string;
  dueDate: string;
  owner: string;
  expectedYield: number;
  priority: "Routine" | "Expedite" | "Critical";
  progress: number;
}

const PRODUCTS = [
  "Sterile tubing set",
  "Diagnostic cartridge",
  "Infusion pump housing",
  "Surgical tray",
  "Respirator filter",
  "Glucose sensor",
  "Sample collection kit",
  "Catheter assembly",
];
const OWNERS = [
  "Maya Patel",
  "Luka Novak",
  "Elena Rossi",
  "Jon Bell",
  "Amara Okafor",
  "Sofia Kim",
];
const STAGES: Array<ProductionStage> = [
  "Queued",
  "Setup",
  "Running",
  "Quality check",
  "Complete",
];
const LINES = Array.from(
  { length: 6 },
  (_, index) => `Line ${String.fromCharCode(65 + index)}`,
);
const PRIORITIES: Array<WorkOrder["priority"]> = [
  "Routine",
  "Expedite",
  "Critical",
];
const productOptions: ReadonlyArray<CellOption<string>> = PRODUCTS.map(
  (value) => ({ value, label: value }),
);
const stageOptions: ReadonlyArray<CellOption<ProductionStage>> = STAGES.map(
  (value) => ({ value, label: value }),
);
const lineOptions: ReadonlyArray<CellOption<string>> = LINES.map((value) => ({
  value,
  label: value,
}));
const ownerOptions: ReadonlyArray<CellOption<string>> = OWNERS.map((value) => ({
  value,
  label: value,
}));
const priorityOptions: ReadonlyArray<CellOption<WorkOrder["priority"]>> =
  PRIORITIES.map((value) => ({ value, label: value }));

const stageTone: Record<ProductionStage, CellTone> = {
  Queued: "neutral",
  Setup: "warning",
  Running: "info",
  "Quality check": "info",
  Complete: "success",
};

const priorityTone: Record<WorkOrder["priority"], CellTone> = {
  Routine: "neutral",
  Expedite: "warning",
  Critical: "danger",
};

export const PRODUCTION_REORDER_COLUMN_ID = "rowOrder";
const PRODUCTION_REORDER_COLUMN_WIDTH = 34;

export function buildProductionWorkOrders(count = 300): Array<WorkOrder> {
  return Array.from({ length: count }, (_, index) => {
    const stage = STAGES[index % STAGES.length];
    const startDay = 1 + (index % 24);
    const dueDay = Math.min(28, startDay + 3 + (index % 5));
    const priority =
      index % 17 === 0 ? "Critical" : index % 6 === 0 ? "Expedite" : "Routine";

    return {
      workOrderId: `WO-26-${String(index + 1).padStart(4, "0")}`,
      product: PRODUCTS[index % PRODUCTS.length],
      line: `Line ${String.fromCharCode(65 + (index % 6))}`,
      stage,
      quantity: 400 + ((index * 137) % 4_600),
      startDate: `2026-08-${String(startDay).padStart(2, "0")}`,
      dueDate: `2026-08-${String(dueDay).padStart(2, "0")}`,
      owner: OWNERS[index % OWNERS.length],
      expectedYield: 91 + ((index * 7) % 86) / 10,
      priority,
      progress:
        stage === "Complete"
          ? 100
          : stage === "Quality check"
            ? 82
            : stage === "Running"
              ? 38 + (index % 42)
              : stage === "Setup"
                ? 14
                : 0,
    };
  });
}

const SCHEDULE_MIN = "2026-07-01";
const SCHEDULE_MAX = "2026-12-31";
const COLUMN_SIZING_STORAGE_KEY = "gigatable-production-column-sizing";

const orderLabel = (field: string) => (row: WorkOrder) =>
  `${field} for ${row.workOrderId}`;
const yieldTone = (value: number): CellTone =>
  value >= 96 ? "success" : value >= 93 ? "warning" : "danger";
const progressTone = (value: number): CellTone =>
  value === 100 ? "success" : value > 0 ? "info" : "neutral";
const parseScheduleDate = (text: string) =>
  parseDemoDate(text, SCHEDULE_MIN, SCHEDULE_MAX);

interface SortHeaderProps {
  label: string;
  sorted: false | "asc" | "desc";
  onToggle: ((event: unknown) => void) | undefined;
}

function SortHeader({ label, sorted, onToggle }: SortHeaderProps) {
  return (
    <button
      type="button"
      className="demo-sort-button"
      disabled={!onToggle}
      onClick={onToggle}
    >
      {label}
      {sorted === "asc" ? " ↑" : sorted === "desc" ? " ↓" : ""}
    </button>
  );
}

/** A header that sorts its column on click; the grid re-renders headers when the sorting state changes. */
const sortHeader =
  (label: string): GigatableColumnDef<WorkOrder>["header"] =>
  ({ column }) => (
    <SortHeader
      label={label}
      sorted={column.getIsSorted()}
      onToggle={
        column.getCanSort() ? column.getToggleSortingHandler() : undefined
      }
    />
  );

interface RowReorder {
  draggedId: RefObject<string | null>;
  onMove: (draggedId: string, targetId: string) => void;
}

const RowReorderContext = createContext<RowReorder | null>(null);

function ReorderHandle({ rowId }: { rowId: string }) {
  const reorder = useContext(RowReorderContext);
  return (
    <button
      type="button"
      draggable
      className="demo-row-reorder-handle"
      aria-label={`Drag to reorder ${rowId}`}
      title="Drag to reorder"
      onDragStart={(event) => {
        if (reorder) reorder.draggedId.current = rowId;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", rowId);
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
        <circle cx="5" cy="3" r="1.25" />
        <circle cx="11" cy="3" r="1.25" />
        <circle cx="5" cy="8" r="1.25" />
        <circle cx="11" cy="8" r="1.25" />
        <circle cx="5" cy="13" r="1.25" />
        <circle cx="11" cy="13" r="1.25" />
      </svg>
    </button>
  );
}

/** The grid's `rowComponent`: every body row is a drop target for the row being dragged by its handle. */
function ReorderableRow({
  row,
  rowProps,
  children,
}: GigatableRowComponentProps<WorkOrder>) {
  const reorder = useContext(RowReorderContext);
  return (
    <tr
      {...rowProps}
      onDragOver={(event) => {
        if (!reorder?.draggedId.current) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDrop={(event) => {
        event.preventDefault();
        const draggedId = reorder?.draggedId.current;
        if (reorder && draggedId && draggedId !== row.id) {
          reorder.onMove(draggedId, row.id);
        }
        if (reorder) reorder.draggedId.current = null;
      }}
      onDragEnd={() => {
        if (reorder) reorder.draggedId.current = null;
      }}
    >
      {children}
    </tr>
  );
}

/** Labels for the column manager; headers themselves are sort buttons. */
export const PRODUCTION_COLUMN_LABELS: Record<string, string> = {
  workOrderId: "Work order",
  product: "Product",
  line: "Line",
  stage: "Stage",
  quantity: "Quantity",
  startDate: "Start",
  dueDate: "Due",
  owner: "Owner",
  expectedYield: "Expected yield",
  priority: "Priority",
  progress: "Progress",
};

export const productionColumns: Array<GigatableColumnDef<WorkOrder>> = [
  {
    id: PRODUCTION_REORDER_COLUMN_ID,
    header: () => <span className="sr-only">Reorder rows</span>,
    size: PRODUCTION_REORDER_COLUMN_WIDTH,
    minSize: PRODUCTION_REORDER_COLUMN_WIDTH,
    maxSize: PRODUCTION_REORDER_COLUMN_WIDTH,
    enableHiding: false,
    enableResizing: false,
    enableSorting: false,
    getCellClassName: () => "demo-row-reorder-cell",
    cell: ({ row }) => <ReorderHandle rowId={row.id} />,
  },
  {
    accessorKey: "workOrderId",
    header: sortHeader("Work order"),
    size: 150,
    footer: ({ table }) => `${table.getRowModel().rows.length} orders`,
  },
  {
    accessorKey: "product",
    header: sortHeader("Product"),
    size: 210,
    editor: selectEditor<WorkOrder>({
      options: productOptions,
      ariaLabel: orderLabel("Product"),
    }),
    parseValue: parseSelectValue(productOptions),
    getClearedValue: () => productOptions[0].value,
  },
  {
    accessorKey: "line",
    header: sortHeader("Line"),
    size: 100,
    editor: selectEditor<WorkOrder>({
      options: lineOptions,
      ariaLabel: orderLabel("Production line"),
    }),
    parseValue: parseSelectValue(lineOptions),
    getClearedValue: () => "Line A",
  },
  {
    accessorKey: "stage",
    header: sortHeader("Stage"),
    size: 150,
    cell: ({ row }) => (
      <BadgeCell
        label={row.original.stage}
        tone={stageTone[row.original.stage]}
      />
    ),
    editor: selectEditor<WorkOrder, ProductionStage>({
      options: stageOptions,
      ariaLabel: orderLabel("Stage"),
      renderOption: (_option, value) => (
        <BadgeCell label={value} tone={stageTone[value]} />
      ),
    }),
    parseValue: parseSelectValue(stageOptions),
    getClearedValue: () => "Queued",
  },
  {
    accessorKey: "quantity",
    header: sortHeader("Quantity"),
    size: 120,
    cell: ({ row }) => row.original.quantity.toLocaleString(),
    editor: numberCellEditor<WorkOrder>({
      ariaLabel: orderLabel("Quantity"),
      min: 1,
      max: 50_000,
      step: 1,
    }),
    parseValue: parseNumberCellValue(1, 50_000),
    getClearedValue: () => 1,
    footer: ({ table }) => {
      let total = 0;
      for (const row of table.getRowModel().rows) {
        total += row.original.quantity;
      }
      return `${total.toLocaleString()} units`;
    },
  },
  {
    accessorKey: "startDate",
    header: sortHeader("Start"),
    size: 120,
    editor: dateEditor<WorkOrder>({
      ariaLabel: orderLabel("Start date"),
      min: SCHEDULE_MIN,
      max: SCHEDULE_MAX,
    }),
    parseValue: parseScheduleDate,
    getClearedValue: () => "",
  },
  {
    accessorKey: "dueDate",
    header: sortHeader("Due"),
    size: 120,
    editor: dateEditor<WorkOrder>({
      ariaLabel: orderLabel("Due date"),
      min: SCHEDULE_MIN,
      max: SCHEDULE_MAX,
    }),
    parseValue: parseScheduleDate,
    getClearedValue: () => "",
  },
  {
    accessorKey: "owner",
    header: sortHeader("Owner"),
    size: 150,
    editor: selectEditor<WorkOrder>({
      options: ownerOptions,
      ariaLabel: orderLabel("Owner"),
    }),
    parseValue: parseSelectValue(ownerOptions),
    getClearedValue: () => OWNERS[0],
  },
  {
    accessorKey: "expectedYield",
    header: sortHeader("Expected yield"),
    size: 180,
    cell: ({ row }) => (
      <ProgressCell
        value={row.original.expectedYield}
        max={100}
        label={`${row.original.expectedYield.toFixed(1)}% expected yield`}
        tone={yieldTone(row.original.expectedYield)}
        formatValue={(current) => `${current.toFixed(1)}%`}
      />
    ),
    editor: numberCellEditor<WorkOrder>({
      ariaLabel: orderLabel("Expected yield"),
      min: 0,
      max: 100,
      step: 0.1,
      variant: "range",
      suffix: "%",
      tone: yieldTone,
    }),
    parseValue: parseNumberCellValue(0, 100),
    getClearedValue: () => 0,
  },
  {
    accessorKey: "priority",
    header: sortHeader("Priority"),
    size: 120,
    cell: ({ row }) => (
      <BadgeCell
        label={row.original.priority}
        tone={priorityTone[row.original.priority]}
      />
    ),
    editor: selectEditor<WorkOrder, WorkOrder["priority"]>({
      options: priorityOptions,
      ariaLabel: orderLabel("Priority"),
      renderOption: (_option, value) => (
        <BadgeCell label={value} tone={priorityTone[value]} />
      ),
    }),
    parseValue: parseSelectValue(priorityOptions),
    getClearedValue: () => "Routine",
  },
  {
    accessorKey: "progress",
    header: sortHeader("Progress"),
    size: 180,
    cell: ({ row }) => (
      <ProgressCell
        value={row.original.progress}
        label={`${row.original.progress}% complete`}
        tone={progressTone(row.original.progress)}
      />
    ),
    editor: numberCellEditor<WorkOrder>({
      ariaLabel: orderLabel("Progress"),
      min: 0,
      max: 100,
      step: 1,
      variant: "range",
      suffix: "%",
      tone: progressTone,
    }),
    parseValue: parseNumberCellValue(0, 100),
    getClearedValue: () => 0,
  },
];

function readStoredColumnSizing(): ColumnSizingState {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(COLUMN_SIZING_STORAGE_KEY) ?? "{}",
    );
    const sizing: ColumnSizingState = {};
    if (parsed && typeof parsed === "object") {
      for (const [columnId, size] of Object.entries(parsed)) {
        if (typeof size === "number") sizing[columnId] = size;
      }
    }
    return sizing;
  } catch {
    return {};
  }
}

/**
 * Saves column widths as they change. It subscribes to the sizing atom on its own, so a resize drag re-renders this
 * component (which renders nothing) instead of the demo.
 */
function PersistColumnSizing({ table }: { table: GigatableTable<WorkOrder> }) {
  const columnSizing = useSelector(table.atoms.columnSizing);
  useEffect(() => {
    window.localStorage.setItem(
      COLUMN_SIZING_STORAGE_KEY,
      JSON.stringify(columnSizing),
    );
  }, [columnSizing]);
  return null;
}

const getWorkOrderId = (row: WorkOrder) => row.workOrderId;

export function ProductionScheduleDemo() {
  const [data, setData] = useState(() => buildProductionWorkOrders());
  const [isColumnManagerOpen, setIsColumnManagerOpen] = useState(false);
  const columnManagerRef = useRef<HTMLDetailsElement>(null);
  const draggedId = useRef<string | null>(null);

  const handleCellsChange = useCallback(
    (changes: Array<CellChange<WorkOrder>>) => {
      setData((rows) => applyCellChanges(rows, changes));
    },
    [],
  );
  const table = useGigatable(
    {
      data,
      columns: productionColumns,
      getRowId: getWorkOrderId,
      onCellsChange: handleCellsChange,
      initialState: {
        columnPinning: {
          start: [PRODUCTION_REORDER_COLUMN_ID, "workOrderId", "product"],
          end: [],
        },
        columnSizing: readStoredColumnSizing(),
      },
      columnResizeMode: "onChange",
      enableColumnResizing: true,
      enableCellPaste: true,
      enableCellClear: true,
      cellFillMode: "both",
      autoEditOnNavigate: true,
    },
    // The toolbar reads history and column visibility; selection and resizing never re-render this component.
    (state) => ({
      canUndo: state.gridHistory.past.length > 0,
      canRedo: state.gridHistory.future.length > 0,
      columnVisibility: state.columnVisibility,
    }),
  );

  const moveOrder = useCallback((draggedRowId: string, targetId: string) => {
    setData((current) => {
      const from = current.findIndex(
        (item) => item.workOrderId === draggedRowId,
      );
      const to = current.findIndex((item) => item.workOrderId === targetId);
      if (from < 0 || to < 0) {
        return current;
      }
      const next = current.slice();
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);
  const rowReorder = useMemo(
    () => ({ draggedId, onMove: moveOrder }),
    [moveOrder],
  );

  const hideableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide());

  useEffect(() => {
    if (!isColumnManagerOpen) {
      return undefined;
    }

    const closeColumnManager = () => setIsColumnManagerOpen(false);
    const handlePointerDown = (event: PointerEvent) => {
      const manager = columnManagerRef.current;
      if (
        manager &&
        event.target instanceof Node &&
        !manager.contains(event.target)
      ) {
        closeColumnManager();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      closeColumnManager();
      columnManagerRef.current?.querySelector<HTMLElement>("summary")?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isColumnManagerOpen]);

  return (
    <div className="demo-scenario-stack">
      <div className="demo-column-toolbar">
        <details
          ref={columnManagerRef}
          className="demo-column-manager"
          open={isColumnManagerOpen}
          onToggle={(event) => setIsColumnManagerOpen(event.currentTarget.open)}
        >
          <summary>
            Manage columns
            <span>
              {table.getVisibleLeafColumns().length}/
              {table.getAllLeafColumns().length}
            </span>
          </summary>
          <div className="demo-column-manager-panel">
            {hideableColumns.map((column) => (
              <label key={column.id}>
                <input
                  type="checkbox"
                  checked={column.getIsVisible()}
                  onChange={column.getToggleVisibilityHandler()}
                />
                {PRODUCTION_COLUMN_LABELS[column.id] ?? column.id}
              </label>
            ))}
          </div>
        </details>
        <p>
          10 editable fields. Double-click, press Enter, or Alt/Option-click to
          edit; drag the leading row handle to reprioritize.
        </p>
        <div className="demo-history-actions">
          <button
            type="button"
            onClick={() => table.undoCellChanges()}
            disabled={!table.state.canUndo}
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => table.redoCellChanges()}
            disabled={!table.state.canRedo}
          >
            Redo
          </button>
        </div>
      </div>

      <div
        className="demo-table-shell"
        style={{ "--gt-table-height": "58vh" } as CSSProperties}
      >
        <PersistColumnSizing table={table} />
        <RowReorderContext.Provider value={rowReorder}>
          <table.AppTable>
            <table.Grid
              aria-label="Production schedule"
              theme={themes.light}
              rowComponent={ReorderableRow}
              showFooter
            />
          </table.AppTable>
        </RowReorderContext.Provider>
      </div>
    </div>
  );
}

export const AdvancedDemoTable = ProductionScheduleDemo;
