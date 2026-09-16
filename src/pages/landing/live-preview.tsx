import type { CSSProperties } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { EditableCell, Gigatable, themes, useGigatable } from "../../gigatable";
import type { EditableCellInputProps } from "../../gigatable";

interface PreviewStrain extends Record<string, unknown> {
  id: string;
  name: string;
  project: string;
  storage: string;
  ph: number;
  viability: number;
  status: string;
}

const previewData: Array<PreviewStrain> = [
  {
    id: "GT-042",
    name: "Astra Lager",
    project: "Future Brew",
    storage: "banked",
    ph: 6.8,
    viability: 97,
    status: "Ready",
  },
  {
    id: "GT-057",
    name: "Kilo Flora",
    project: "BioPioneer",
    storage: "banked",
    ph: 7.1,
    viability: 98,
    status: "Validated",
  },
  {
    id: "GT-063",
    name: "Nova Ale",
    project: "Gen Revolution",
    storage: "unbanked",
    ph: 6.6,
    viability: 94,
    status: "Review",
  },
  {
    id: "GT-088",
    name: "Helio Culture",
    project: "Quantum Flora",
    storage: "banked",
    ph: 7.4,
    viability: 96,
    status: "Ready",
  },
  {
    id: "GT-104",
    name: "Vera Cell",
    project: "Project Zero",
    storage: "banked",
    ph: 6.9,
    viability: 99,
    status: "Validated",
  },
  {
    id: "GT-118",
    name: "Orbit Malt",
    project: "Super Project",
    storage: "unbanked",
    ph: 7.2,
    viability: 95,
    status: "Queued",
  },
  {
    id: "GT-124",
    name: "Lumen Koji",
    project: "Bright Cellar",
    storage: "banked",
    ph: 6.7,
    viability: 96,
    status: "Ready",
  },
  {
    id: "GT-131",
    name: "Cinder Bloom",
    project: "Thermo Vault",
    storage: "banked",
    ph: 7,
    viability: 97,
    status: "Validated",
  },
  {
    id: "GT-149",
    name: "Echo Spore",
    project: "Signal Lab",
    storage: "unbanked",
    ph: 6.5,
    viability: 93,
    status: "Review",
  },
];

const PreviewTextInput = ({
  value,
  onChange,
  onBlur,
  onKeyDown,
}: EditableCellInputProps<unknown>) => (
  <input
    aria-label="Cell value"
    autoFocus
    value={String(value ?? "")}
    onChange={onChange}
    onBlur={onBlur}
    onKeyDown={onKeyDown}
  />
);

const previewColumns: Array<ColumnDef<PreviewStrain>> = [
  { accessorKey: "id", header: "ID", size: 96 },
  {
    accessorKey: "name",
    header: "Name",
    size: 190,
    cell: (cell) => <EditableCell {...cell} renderInput={PreviewTextInput} />,
    meta: { editable: true },
  },
  { accessorKey: "project", header: "Project", size: 210 },
  { accessorKey: "storage", header: "Storage", size: 132 },
  {
    accessorKey: "ph",
    header: "pH",
    size: 96,
    cell: (cell) => <EditableCell {...cell} renderInput={PreviewTextInput} />,
    meta: {
      editable: true,
      parsePastedValue: (value) => Number(value),
    },
  },
  {
    accessorKey: "viability",
    header: "Viability",
    size: 136,
    cell: (cell) => <EditableCell {...cell} renderInput={PreviewTextInput} />,
    meta: {
      editable: true,
      parsePastedValue: (value) => Number(value),
    },
  },
  { accessorKey: "status", header: "Status", size: 190 },
];

export function LivePreview() {
  const { table, paste, applyFill, applyHorizontalFill, undo, redo } =
    useGigatable({
      columns: previewColumns,
      data: previewData,
      history: true,
      enableColumnResizing: true,
      columnResizeMode: "onChange",
    });
  return (
    <div
      className="gt-landing-preview"
      style={
        { "--gt-table-height": "310px", colorScheme: "light" } as CSSProperties
      }
    >
      <Gigatable
        theme={themes.light}
        table={table}
        fillDirection="both"
        paste={paste}
        undo={undo}
        redo={redo}
        applyFill={applyFill}
        applyHorizontalFill={applyHorizontalFill}
        allowRangeSelection
        allowColumnResizing
        allowCellSelection
        allowFillHandle
        allowQuickEdit
        allowHistory
        allowPaste
      />
    </div>
  );
}
