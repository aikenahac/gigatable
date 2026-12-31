import type { RowData } from "@tanstack/react-table";
import * as React from "react";
import {
  handleEditorKeyDown,
  type GridEditor,
  type GridEditorProps,
} from "../index";
import {
  cellToneColors,
  resolveCellLabel,
  type CellLabel,
  type CellTone,
} from "./types";

export type NumberCellVariant = "number" | "range";

export function normalizeNumberCellValue(
  value: string | number,
  min?: number,
  max?: number,
): number | null {
  if (typeof value === "string" && value.trim() === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(Math.max(parsed, min ?? -Infinity), max ?? Infinity);
}

/** Options for {@link numberCellEditor}. */
export interface NumberCellEditorOptions<TData extends RowData = RowData> {
  /** Accessible name for the numeric editor. */
  ariaLabel: CellLabel<TData>;
  /** Lowest committed value. */
  min?: number;
  /** Highest committed value. */
  max?: number;
  /** Numeric increment used by the editor. */
  step?: number;
  /** Use a number input or a range slider paired with a number input. */
  variant?: NumberCellVariant;
  /** Semantic color of the slider. */
  tone?: CellTone | ((value: number) => CellTone);
  /** Compact suffix shown beside the editable numeric value. */
  suffix?: string;
}

interface NumberInputProps<TData extends RowData>
  extends NumberCellEditorOptions<TData> {
  editor: GridEditorProps<TData>;
}

function NumberInput<TData extends RowData>({
  editor,
  ariaLabel: ariaLabelOption,
  min,
  max,
  step = 1,
  variant = "number",
  tone = "info",
  suffix,
}: NumberInputProps<TData>) {
  const ariaLabel = resolveCellLabel(ariaLabelOption, editor.row);
  const value = typeof editor.value === "number" ? editor.value : 0;
  // Typing on the selected cell starts the draft with the typed character.
  const [draft, setDraft] = React.useState(
    editor.initialInput ?? String(editor.value ?? ""),
  );
  const groupRef = React.useRef<HTMLDivElement>(null);

  const finishEditing = (move?: Parameters<typeof editor.commit>[1]) => {
    const parsed = normalizeNumberCellValue(draft, min, max);
    if (parsed === null) editor.cancel();
    else editor.commit(parsed, move);
  };
  const handleKeyDown = (event: React.KeyboardEvent) => {
    handleEditorKeyDown(
      event,
      {
        commit: (_value, options) => finishEditing(options),
        cancel: editor.cancel,
      },
      () => draft,
    );
  };
  const handleBlur = (event: React.FocusEvent) => {
    if (
      event.relatedTarget instanceof Node &&
      groupRef.current?.contains(event.relatedTarget)
    ) {
      return;
    }
    finishEditing();
  };
  const sliderValue = normalizeNumberCellValue(draft, min, max) ?? value;
  const sliderMin = min ?? 0;
  const sliderMax = max ?? 100;
  const sliderPercentage =
    sliderMax > sliderMin
      ? ((sliderValue - sliderMin) / (sliderMax - sliderMin)) * 100
      : 0;
  const resolvedTone = typeof tone === "function" ? tone(sliderValue) : tone;
  const sliderColor = cellToneColors[resolvedTone];

  return (
    <div
      ref={groupRef}
      className="flex h-full min-w-0 w-full items-center gap-2"
      onBlur={handleBlur}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {variant === "range" ? (
        <div className="relative h-8 min-w-12 flex-1">
          <input
            autoFocus
            type="range"
            aria-label={`${ariaLabel} slider`}
            min={min}
            max={max}
            step={step}
            value={sliderValue}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
            className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full shadow-inner transition-shadow peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--gt-selection-outline)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--gt-row-bg)]"
            style={{
              background:
                "color-mix(in srgb, var(--gt-cell-text-color) 12%, transparent)",
            }}
          >
            <span
              className="block h-full rounded-full transition-[width] duration-150"
              style={{ width: `${sliderPercentage}%`, background: sliderColor }}
            />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 size-[1.125rem] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--gt-row-bg)] shadow-[0_2px_8px_rgba(0,0,0,0.35)] transition-[left] duration-150"
            style={{ left: `${sliderPercentage}%`, background: sliderColor }}
          />
        </div>
      ) : null}
      <label
        className={
          variant === "range"
            ? "flex h-8 min-w-[3.5rem] flex-none items-center justify-end rounded-lg border border-transparent px-1 text-[0.72rem] font-semibold tabular-nums text-[var(--gt-cell-text-color)] transition-colors hover:border-[var(--gt-cell-border-color)] focus-within:border-[var(--gt-selection-outline)] focus-within:bg-[color-mix(in_srgb,var(--gt-selection-outline)_8%,var(--gt-row-bg))]"
            : "flex h-full w-full items-center gap-1"
        }
      >
        <input
          autoFocus={variant === "number"}
          type="number"
          aria-label={ariaLabel}
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onFocus={(event) => {
            if (editor.initialInput === null) event.currentTarget.select();
          }}
          onKeyDown={handleKeyDown}
          className={
            variant === "range"
              ? "min-w-0 w-[2.75rem] appearance-none bg-transparent p-0 text-right text-inherit font-inherit outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              : "m-0 h-full min-w-0 flex-1 border-none bg-transparent p-0 text-inherit outline-none [font:inherit] [&::-webkit-inner-spin-button]:appearance-none"
          }
        />
        {suffix ? <span aria-hidden="true">{suffix}</span> : null}
      </label>
    </div>
  );
}

/**
 * Inline numeric editor that keeps values numbers and clamps them to `min`/`max`: a plain number input, or a slider
 * paired with one (`variant: "range"`). Pair it with {@link parseNumberCellValue} so pastes follow the same bounds.
 *
 * @example
 * ```tsx
 * { accessorKey: "progress", editor: numberCellEditor({ ariaLabel: "Progress", min: 0, max: 100, variant: "range" }) }
 * ```
 */
export function numberCellEditor<TData extends RowData = RowData>(
  options: NumberCellEditorOptions<TData>,
): GridEditor<TData> {
  return {
    kind: "inline",
    // A slider has nothing to type into until the number field has focus.
    startsOnType: options.variant !== "range",
    render: (editor) => <NumberInput editor={editor} {...options} />,
  };
}

/** A column `parseValue` for numeric columns: clamps to the bounds, clears on blank, rejects anything else. */
export function parseNumberCellValue(
  min?: number,
  max?: number,
): (text: string) => number | null | undefined {
  return (text) => {
    if (text.trim() === "") return null;
    const parsed = normalizeNumberCellValue(text.replace(",", "."), min, max);
    return parsed === null ? undefined : parsed;
  };
}
