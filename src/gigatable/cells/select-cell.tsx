import type { RowData } from "@tanstack/react-table";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";
import { overlayEditor, type GridEditor, type GridEditorProps } from "../index";
import { overlayEventGuards, useCellOverlay } from "./overlay";
import { resolveCellLabel, type CellLabel, type CellOption } from "./types";

/** Options for {@link selectEditor}. */
export interface SelectEditorOptions<
  TValue extends string,
  TData extends RowData = RowData,
> {
  /** Stable list of selectable values. */
  options: ReadonlyArray<CellOption<TValue>>;
  /** Accessible name for the option list. */
  ariaLabel: CellLabel<TData>;
  /** Text shown when the list is empty. */
  placeholder?: string;
  /** Optional rich renderer for each option; reuse it in the column's `cell` for a matching display. */
  renderOption?: (
    option: CellOption<TValue> | undefined,
    value: TValue,
  ) => React.ReactNode;
}

function findEnabledOption<TValue extends string>(
  options: ReadonlyArray<CellOption<TValue>>,
  startIndex: number,
  direction: 1 | -1,
) {
  if (options.length === 0) return -1;
  for (let offset = 0; offset < options.length; offset += 1) {
    const index =
      (startIndex + direction * offset + options.length) % options.length;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

function findTypeaheadMatch<TValue extends string>(
  options: ReadonlyArray<CellOption<TValue>>,
  text: string,
) {
  const query = text.toLocaleLowerCase();
  return options.findIndex(
    (option) =>
      !option.disabled && option.label.toLocaleLowerCase().startsWith(query),
  );
}

interface SelectListboxProps<TData extends RowData, TValue extends string>
  extends SelectEditorOptions<TValue, TData> {
  editor: GridEditorProps<TData>;
}

function SelectListbox<TData extends RowData, TValue extends string>({
  editor,
  options,
  ariaLabel,
  placeholder = "No options",
  renderOption,
}: SelectListboxProps<TData, TValue>) {
  const value = editor.value as TValue;
  const listboxRef = React.useRef<HTMLDivElement>(null);
  const listboxId = React.useId();
  const [activeIndex, setActiveIndex] = React.useState(() => {
    // Typing on the selected cell opens the list on the first option that starts with the typed character.
    const typed = editor.initialInput
      ? findTypeaheadMatch(options, editor.initialInput)
      : -1;
    if (typed >= 0) return typed;
    const current = options.findIndex((option) => option.value === value);
    return current >= 0 ? current : findEnabledOption(options, 0, 1);
  });
  const typeaheadRef = React.useRef(editor.initialInput ?? "");
  const typeaheadTimerRef = React.useRef<number | null>(null);
  useCellOverlay(editor.cellRef, listboxRef, {
    onDismiss: editor.cancel,
  });

  React.useEffect(() => {
    listboxRef.current?.focus({ preventScroll: true });
    return () => {
      if (typeaheadTimerRef.current !== null) {
        window.clearTimeout(typeaheadTimerRef.current);
      }
    };
  }, []);

  const move = (direction: 1 | -1) => {
    const start =
      activeIndex < 0 ? (direction === 1 ? 0 : -1) : activeIndex + direction;
    const nextIndex = findEnabledOption(options, start, direction);
    if (nextIndex >= 0) setActiveIndex(nextIndex);
  };

  const commitIndex = (index: number) => {
    const option = options[index];
    if (option && !option.disabled) editor.commit(option.value);
  };

  const handleTypeahead = (key: string) => {
    typeaheadRef.current += key;
    if (typeaheadTimerRef.current !== null) {
      window.clearTimeout(typeaheadTimerRef.current);
    }
    typeaheadTimerRef.current = window.setTimeout(() => {
      typeaheadRef.current = "";
    }, 600);
    const match = findTypeaheadMatch(options, typeaheadRef.current);
    if (match >= 0) setActiveIndex(match);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Tab is left alone: the editor `leavesOnTab`, so the grid moves to the next cell.
    if (event.key === "Tab") return;
    const handled = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      handled();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      handled();
      const nextIndex = findEnabledOption(
        options,
        event.key === "Home" ? 0 : options.length - 1,
        event.key === "Home" ? 1 : -1,
      );
      if (nextIndex >= 0) setActiveIndex(nextIndex);
    } else if (event.key === "Enter" || event.key === " ") {
      handled();
      commitIndex(activeIndex);
    } else if (event.key === "Escape") {
      handled();
      editor.cancel();
    } else if (
      event.key.length === 1 &&
      /\S/.test(event.key) &&
      !event.metaKey &&
      !event.ctrlKey
    ) {
      handled();
      handleTypeahead(event.key);
    }
  };

  const activeOption = options[activeIndex];

  return createPortal(
    <div
      ref={listboxRef}
      id={listboxId}
      role="listbox"
      aria-label={resolveCellLabel(ariaLabel, editor.row)}
      aria-activedescendant={
        activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
      }
      tabIndex={0}
      className="fixed z-[110] max-h-72 min-w-44 overflow-auto rounded-xl border border-[var(--gt-cell-border-color)] bg-[var(--gt-row-bg)] p-1.5 text-sm text-[var(--gt-cell-text-color)] shadow-2xl outline-none ring-1 ring-black/5 focus-visible:ring-2 focus-visible:ring-[var(--gt-selection-outline)]"
      onKeyDown={handleKeyDown}
      {...overlayEventGuards}
    >
      {options.length === 0 ? (
        <div className="px-3 py-2 opacity-60">{placeholder}</div>
      ) : (
        options.map((option, index) => {
          const isActive = index === activeIndex;
          const isSelected = option.value === value;
          return (
            <div
              key={option.value}
              id={`${listboxId}-option-${index}`}
              role="option"
              aria-selected={isSelected}
              aria-disabled={option.disabled || undefined}
              className={clsx(
                "flex min-h-9 items-center justify-between gap-3 rounded-lg px-2.5 py-1.5",
                option.disabled
                  ? "cursor-not-allowed opacity-40"
                  : "cursor-pointer",
              )}
              style={
                isActive
                  ? {
                      background:
                        "color-mix(in srgb, var(--gt-selection-outline) 14%, var(--gt-row-bg))",
                    }
                  : undefined
              }
              onMouseEnter={() => {
                if (!option.disabled) setActiveIndex(index);
              }}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commitIndex(index)}
            >
              <span className="min-w-0 truncate">
                {renderOption?.(option, option.value) ?? option.label}
              </span>
              <span
                aria-hidden="true"
                className={clsx(
                  "text-xs font-bold text-[var(--gt-selection-outline)]",
                  isSelected ? "opacity-100" : "opacity-0",
                )}
              >
                ✓
              </span>
            </div>
          );
        })
      )}
      <span className="sr-only" aria-live="polite">
        {activeOption?.label}
      </span>
    </div>,
    document.body,
  );
}

/**
 * Keyboard-first listbox editor with no third-party UI dependency. The list exists only while the cell is edited; the
 * column's `cell` stays a plain display. Enter, F2, double-click, Alt+ArrowDown or typing a character opens it.
 *
 * @example
 * ```tsx
 * { accessorKey: "status", editor: selectEditor({ options: statusOptions, ariaLabel: "Status" }) }
 * ```
 */
export function selectEditor<
  TData extends RowData = RowData,
  TValue extends string = string,
>(options: SelectEditorOptions<TValue, TData>): GridEditor<TData> {
  return overlayEditor<TData>(
    (editor) => <SelectListbox editor={editor} {...options} />,
    { startsOnType: true, leavesOnTab: true },
  );
}

/**
 * Keeps pasted and filled text inside a select column's options: matches a value or a label, case-insensitively, and
 * rejects anything else. Use it as the column's `parseValue`.
 */
export function parseSelectValue<TValue extends string>(
  options: ReadonlyArray<CellOption<TValue>>,
): (text: string) => TValue | undefined {
  return (text) => {
    const query = text.trim().toLocaleLowerCase();
    return options.find(
      (option) =>
        !option.disabled &&
        (option.value.toLocaleLowerCase() === query ||
          option.label.toLocaleLowerCase() === query),
    )?.value;
  };
}
