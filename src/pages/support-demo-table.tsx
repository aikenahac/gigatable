import { useCallback, useState, type CSSProperties } from "react";
import {
  applyCellChanges,
  textEditor,
  themes,
  useGigatable,
  type CellChange,
  type GigatableColumnDef,
} from "../gigatable";
import {
  BadgeCell,
  CellTrigger,
  dateEditor,
  dialogEditor,
  numberCellEditor,
  parseNumberCellValue,
  parseSelectValue,
  popoverEditor,
  ProgressCell,
  selectEditor,
  type CellOption,
  type CellTone,
} from "../gigatable/cells";
import { parseDemoDate } from "./demo-editor-utils";

type TicketPriority = "low" | "normal" | "high" | "urgent";
type TicketStatus = "new" | "investigating" | "waiting" | "resolved";
type TicketChannel = "email" | "chat" | "phone" | "api";

interface SupportTicket extends Record<string, unknown> {
  id: string;
  subject: string;
  customer: string;
  channel: TicketChannel;
  priority: TicketPriority;
  status: TicketStatus;
  agent: string;
  slaDate: string;
  progress: number;
  summary: string;
}

const customerAccounts = [
  { value: "Northstar Labs", plan: "Scale", region: "Europe" },
  { value: "Arcade Cloud", plan: "Business", region: "North America" },
  { value: "Meridian Health", plan: "Enterprise", region: "Asia Pacific" },
  { value: "Cinder Works", plan: "Scale", region: "Europe" },
  { value: "Juniper Travel", plan: "Business", region: "North America" },
  { value: "Beacon Foods", plan: "Enterprise", region: "Asia Pacific" },
] as const;
const agentProfiles = [
  { value: "Ava Singh", team: "Identity" },
  { value: "Mateo Silva", team: "Platform" },
  { value: "Nora Kim", team: "Data" },
  { value: "Leo Martin", team: "Billing" },
  { value: "Sara Novak", team: "Applications" },
] as const;
const subjects = [
  "SSO provisioning is delayed",
  "Export contains duplicate records",
  "Webhook deliveries are timing out",
  "Billing seats need reconciliation",
  "Dashboard filters reset unexpectedly",
  "Mobile session cannot refresh",
];
const channelOptions: ReadonlyArray<CellOption<TicketChannel>> = [
  { value: "email", label: "Email" },
  { value: "chat", label: "Chat" },
  { value: "phone", label: "Phone" },
  { value: "api", label: "API" },
];
const priorityOptions: ReadonlyArray<CellOption<TicketPriority>> = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];
const statusOptions: ReadonlyArray<CellOption<TicketStatus>> = [
  { value: "new", label: "New" },
  { value: "investigating", label: "Investigating" },
  { value: "waiting", label: "Waiting" },
  { value: "resolved", label: "Resolved" },
];
const customerOptions: ReadonlyArray<CellOption<string>> = customerAccounts.map(
  ({ value }) => ({ value, label: value }),
);
const agentOptions: ReadonlyArray<CellOption<string>> = agentProfiles.map(
  ({ value }) => ({ value, label: value }),
);

const priorityTone: Record<TicketPriority, CellTone> = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
};
const statusTone: Record<TicketStatus, CellTone> = {
  new: "info",
  investigating: "warning",
  waiting: "neutral",
  resolved: "success",
};

const SLA_MIN = "2026-07-31";
const SLA_MAX = "2027-12-31";

const renderChannel = (value: TicketChannel) => (
  <BadgeCell
    label={value.toUpperCase()}
    tone={value === "api" ? "info" : "neutral"}
  />
);
const renderPriority = (value: TicketPriority) => (
  <BadgeCell
    label={
      priorityOptions.find((option) => option.value === value)?.label ?? value
    }
    tone={priorityTone[value]}
  />
);
const renderStatus = (value: TicketStatus) => (
  <BadgeCell
    label={
      statusOptions.find((option) => option.value === value)?.label ?? value
    }
    tone={statusTone[value]}
  />
);

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const ticketLabel = (field: string) => (row: SupportTicket) =>
  `${field} for ${row.id}`;

function renderAccountPicker(
  label: string,
  options: ReadonlyArray<CellOption<string>>,
) {
  return function AccountPicker({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) {
    return (
      <label className="grid gap-2 text-xs font-semibold">
        {label}
        <select
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className="rounded border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] px-2 py-2"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  };
}

export function buildSupportTickets(count = 250): Array<SupportTicket> {
  return Array.from({ length: count }, (_, index) => {
    const customer = customerAccounts[index % customerAccounts.length].value;
    const agent = agentProfiles[index % agentProfiles.length].value;
    const status = statusOptions[index % statusOptions.length].value;
    const subject = subjects[index % subjects.length];
    const day = String((index % 27) + 1).padStart(2, "0");
    return {
      id: `TKT-${String(index + 1201).padStart(5, "0")}`,
      subject,
      customer,
      channel: channelOptions[index % channelOptions.length].value,
      priority: priorityOptions[index % priorityOptions.length].value,
      status,
      agent,
      slaDate: `2026-08-${day}`,
      progress:
        status === "resolved"
          ? 100
          : status === "waiting"
            ? 62
            : status === "investigating"
              ? 38
              : 12,
      summary: `${customer} reported that ${subject.toLowerCase()}. The support team owns the next response.`,
    };
  });
}

export const supportColumns: Array<GigatableColumnDef<SupportTicket>> = [
  { accessorKey: "id", header: "Ticket", size: 105 },
  {
    accessorKey: "subject",
    header: "Subject",
    size: 250,
    editor: textEditor<SupportTicket>(),
    getClearedValue: () => "",
  },
  {
    accessorKey: "customer",
    header: "Customer",
    size: 165,
    cell: ({ row }) => <CellTrigger>{row.original.customer}</CellTrigger>,
    editor: popoverEditor<SupportTicket, string>({
      ariaLabel: ticketLabel("Customer"),
      renderEditor: renderAccountPicker("Customer account", customerOptions),
      details: (value) => {
        const account = customerAccounts.find(
          (candidate) => candidate.value === value,
        );
        return (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
            <dt className="opacity-60">Plan</dt>
            <dd>{account?.plan ?? "Unknown"}</dd>
            <dt className="opacity-60">Region</dt>
            <dd>{account?.region ?? "Unknown"}</dd>
          </dl>
        );
      },
    }),
    parseValue: parseSelectValue(customerOptions),
    getClearedValue: () => customerOptions[0].value,
  },
  {
    accessorKey: "channel",
    header: "Channel",
    size: 95,
    cell: ({ row }) => renderChannel(row.original.channel),
    editor: selectEditor<SupportTicket, TicketChannel>({
      options: channelOptions,
      ariaLabel: ticketLabel("Channel"),
      renderOption: (_option, value) => renderChannel(value),
    }),
    parseValue: parseSelectValue(channelOptions),
    getClearedValue: () => "email",
  },
  {
    accessorKey: "priority",
    header: "Priority",
    size: 110,
    cell: ({ row }) => renderPriority(row.original.priority),
    editor: selectEditor<SupportTicket, TicketPriority>({
      options: priorityOptions,
      ariaLabel: ticketLabel("Priority"),
      renderOption: (_option, value) => renderPriority(value),
    }),
    parseValue: parseSelectValue(priorityOptions),
    getClearedValue: () => "normal",
  },
  {
    accessorKey: "status",
    header: "Status",
    size: 125,
    cell: ({ row }) => renderStatus(row.original.status),
    editor: selectEditor<SupportTicket, TicketStatus>({
      options: statusOptions,
      ariaLabel: ticketLabel("Status"),
      renderOption: (_option, value) => renderStatus(value),
    }),
    parseValue: parseSelectValue(statusOptions),
    getClearedValue: () => "new",
  },
  {
    accessorKey: "agent",
    header: "Assigned agent",
    size: 160,
    cell: ({ row }) => <CellTrigger>{row.original.agent}</CellTrigger>,
    editor: popoverEditor<SupportTicket, string>({
      ariaLabel: ticketLabel("Assigned agent"),
      renderEditor: renderAccountPicker("Assigned agent", agentOptions),
      details: (value) => {
        const profile = agentProfiles.find(
          (candidate) => candidate.value === value,
        );
        return (
          <p className="m-0 text-xs opacity-70">
            {profile?.team ?? "General"} support · Online now
          </p>
        );
      },
    }),
    parseValue: parseSelectValue(agentOptions),
    getClearedValue: () => agentOptions[0].value,
  },
  {
    accessorKey: "slaDate",
    header: "SLA due",
    size: 135,
    cell: ({ row }) =>
      row.original.slaDate
        ? dateFormatter.format(new Date(`${row.original.slaDate}T00:00:00Z`))
        : "",
    editor: dateEditor<SupportTicket>({
      ariaLabel: ticketLabel("SLA date"),
      min: SLA_MIN,
      max: SLA_MAX,
    }),
    parseValue: (text) => parseDemoDate(text, SLA_MIN, SLA_MAX),
    getClearedValue: () => "",
  },
  {
    accessorKey: "progress",
    header: "Resolution",
    size: 175,
    cell: ({ row }) => (
      <ProgressCell
        value={row.original.progress}
        label={`Resolution progress for ${row.original.id}`}
        tone={row.original.progress === 100 ? "success" : "info"}
      />
    ),
    editor: numberCellEditor<SupportTicket>({
      ariaLabel: ticketLabel("Resolution progress"),
      min: 0,
      max: 100,
      step: 1,
      variant: "range",
      suffix: "%",
      tone: (value) => (value === 100 ? "success" : "info"),
    }),
    parseValue: parseNumberCellValue(0, 100),
    getClearedValue: () => 0,
  },
  {
    accessorKey: "summary",
    header: "Conversation",
    size: 130,
    cell: () => <CellTrigger variant="button">Edit ticket</CellTrigger>,
    editor: dialogEditor<SupportTicket, string>({
      title: (_value, row) => `${row.id} · ${row.subject}`,
      description: (_value, row) => `${row.customer} via ${row.channel}`,
      renderEditor: ({ value, onChange }) => (
        <label className="grid gap-2 text-sm font-semibold">
          Conversation summary
          <textarea
            autoFocus
            rows={8}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            className="w-full resize-y rounded border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] p-3 font-normal leading-6"
          />
        </label>
      ),
    }),
    enableCellFill: false,
    getClearedValue: () => "",
  },
];

const getTicketId = (row: SupportTicket) => row.id;
export function SupportOperationsDemo() {
  const [data, setData] = useState(() => buildSupportTickets());
  const handleCellsChange = useCallback(
    (changes: Array<CellChange<SupportTicket>>) => {
      setData((rows) => applyCellChanges(rows, changes));
    },
    [],
  );
  const table = useGigatable(
    {
      columns: supportColumns,
      data,
      getRowId: getTicketId,
      onCellsChange: handleCellsChange,
      enableColumnResizing: true,
      columnResizeMode: "onChange",
      enableCellPaste: true,
      enableCellClear: true,
      cellFillMode: "both",
    },
    (state) => ({
      canUndo: state.gridHistory.past.length > 0,
      canRedo: state.gridHistory.future.length > 0,
    }),
  );

  return (
    <div className="demo-scenario-stack">
      <div className="demo-control-bar">
        <p className="demo-live-count">
          <strong>250 active tickets · 9 editable fields</strong>
          <span>Double-click, press Enter, or Alt/Option-click to edit</span>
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
        <table.AppTable>
          <table.Grid aria-label="Support tickets" theme={themes.light} />
        </table.AppTable>
      </div>
    </div>
  );
}
