import { useCallback, useState, type CSSProperties } from "react";
import {
  applyCellChanges,
  numberEditor,
  textEditor,
  themes,
  useGigatable,
  type CellChange,
  type GigatableColumnDef,
} from "../../gigatable";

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

const text = textEditor<PreviewStrain>();
const number = numberEditor<PreviewStrain>();

const previewColumns: Array<GigatableColumnDef<PreviewStrain>> = [
  { accessorKey: "id", header: "ID", size: 96 },
  { accessorKey: "name", header: "Name", size: 190, editor: text },
  { accessorKey: "project", header: "Project", size: 210 },
  { accessorKey: "storage", header: "Storage", size: 132 },
  { accessorKey: "ph", header: "pH", size: 96, editor: number },
  { accessorKey: "viability", header: "Viability", size: 136, editor: number },
  { accessorKey: "status", header: "Status", size: 190 },
];

const getPreviewRowId = (row: PreviewStrain) => row.id;

export function LivePreview() {
  const [data, setData] = useState(previewData);
  const handleCellsChange = useCallback(
    (changes: Array<CellChange<PreviewStrain>>) => {
      setData((rows) => applyCellChanges(rows, changes));
    },
    [],
  );
  const table = useGigatable({
    columns: previewColumns,
    data,
    getRowId: getPreviewRowId,
    onCellsChange: handleCellsChange,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    enableCellPaste: true,
    enableCellClear: true,
    cellFillMode: "both",
  });
  return (
    <div
      className="gt-landing-preview"
      style={
        { "--gt-table-height": "310px", colorScheme: "light" } as CSSProperties
      }
    >
      <table.AppTable>
        <table.Grid aria-label="Strain registry preview" theme={themes.light} />
      </table.AppTable>
    </div>
  );
}
