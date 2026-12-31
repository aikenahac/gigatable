import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import { columns } from "../columns";
import { applyCellChanges, themes, useGigatable } from "../gigatable";
import type { CellChange, GigatableColumnDef } from "../gigatable";
import { strains, type Strain } from "../strains";

export const REGISTRY_SIZE_OPTIONS = [
  100, 500, 1_000, 5_000, 10_000, 100_000,
] as const;

export type RegistrySize = (typeof REGISTRY_SIZE_OPTIONS)[number];

export interface RegistryMetrics {
  preparationMs: number | null;
  commitMs: number | null;
  readyMs: number | null;
}

export function buildRegistryRows(size: RegistrySize): Array<Strain> {
  return Array.from(
    { length: size },
    (_, index) => strains[index % strains.length],
  );
}

export function getRegistryRowId(index: number): string {
  return `registry-${index + 1}`;
}

function formatDuration(value: number | null): string {
  return value === null ? "Measuring…" : `${value.toFixed(1)} ms`;
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function LiveFpsMetric() {
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    let animationFrame = 0;
    let frameCount = 0;
    let sampleStartedAt = performance.now();

    const resetSample = () => {
      frameCount = 0;
      sampleStartedAt = performance.now();
    };
    const measureFrame = (now: number) => {
      frameCount += 1;
      const elapsed = now - sampleStartedAt;
      if (elapsed >= 1_000) {
        setFps(Math.round((frameCount * 1_000) / elapsed));
        frameCount = 0;
        sampleStartedAt = now;
      }
      animationFrame = requestAnimationFrame(measureFrame);
    };

    document.addEventListener("visibilitychange", resetSample);
    animationFrame = requestAnimationFrame(measureFrame);
    return () => {
      cancelAnimationFrame(animationFrame);
      document.removeEventListener("visibilitychange", resetSample);
    };
  }, []);

  return (
    <div>
      <strong>{fps === null ? "Measuring…" : `${fps} FPS`}</strong>
      <span>Live FPS</span>
    </div>
  );
}

const registryColumns: Array<GigatableColumnDef<Strain>> = [
  {
    id: "registryId",
    accessorFn: (_row, index) => `BIO-${String(index + 1).padStart(6, "0")}`,
    header: "Registry ID",
    size: 130,
  },
  ...columns.slice(1),
];
export const REGISTRY_COLUMN_COUNT = registryColumns.length;

const initialRows = buildRegistryRows(1_000);

export function BiobankRegistryDemo() {
  const [data, setData] = useState<Array<Strain>>(initialRows);
  const [selectedSize, setSelectedSize] = useState<RegistrySize>(1_000);
  const [metrics, setMetrics] = useState<RegistryMetrics>({
    preparationMs: null,
    commitMs: null,
    readyMs: null,
  });
  const [isTransitionPending, beginTransition] = useTransition();
  const measurementRef = useRef({
    startedAt: 0,
    commitStartedAt: 0,
    preparationMs: 0,
    // A dataset load is being timed. Edits change `data` too, and must not be reported as a load.
    isPending: true,
  });

  const handleCellsChange = useCallback(
    (changes: Array<CellChange<Strain>>) =>
      setData((rows) => applyCellChanges(rows, changes)),
    [],
  );

  // Only the undo/redo buttons read table state here; selection never re-renders this component.
  const table = useGigatable(
    {
      columns: registryColumns,
      data,
      getRowId: (_row, index) => getRegistryRowId(index),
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
  const { canUndo, canRedo } = table.state;

  useLayoutEffect(() => {
    const commitAt = performance.now();
    const measurement = measurementRef.current;
    if (!measurement.isPending) {
      return;
    }
    if (!measurement.startedAt) {
      measurement.startedAt = commitAt;
      measurement.commitStartedAt = commitAt;
    }
    const commitMs = commitAt - measurement.commitStartedAt;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        measurement.isPending = false;
        setMetrics({
          preparationMs: measurement.preparationMs,
          commitMs,
          readyMs: performance.now() - measurement.startedAt,
        });
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [data]);

  const handleSizeChange = (nextSize: RegistrySize) => {
    const startedAt = performance.now();
    const nextRows = buildRegistryRows(nextSize);
    const preparationMs = performance.now() - startedAt;
    measurementRef.current = {
      startedAt,
      commitStartedAt: performance.now(),
      preparationMs,
      isPending: true,
    };
    setSelectedSize(nextSize);
    setMetrics({
      preparationMs,
      commitMs: null,
      readyMs: null,
    });
    beginTransition(() => {
      setData(nextRows);
    });
  };

  const metricCards = useMemo(
    () => [
      {
        label: "Data preparation",
        value: formatDuration(metrics.preparationMs),
      },
      { label: "Table commit", value: formatDuration(metrics.commitMs) },
      { label: "Ready", value: formatDuration(metrics.readyMs) },
    ],
    [metrics],
  );

  return (
    <div className="demo-scenario-stack">
      <div className="demo-control-bar">
        <label className="demo-size-control">
          <span>Registry size</span>
          <span className="demo-size-select">
            <select
              aria-label="Registry size"
              value={selectedSize}
              onChange={(event) =>
                handleSizeChange(Number(event.target.value) as RegistrySize)
              }
            >
              {REGISTRY_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {formatCount(size)} strains
                </option>
              ))}
            </select>
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
              <path d="m3.5 6 4.5 4.5L12.5 6" />
            </svg>
          </span>
        </label>
        <p className="demo-live-count" aria-live="polite">
          <strong>
            {isTransitionPending
              ? "Preparing registry…"
              : `${formatCount(data.length)} strains loaded`}
          </strong>
          <span>300 biological attributes</span>
        </p>
        <div className="demo-history-actions">
          <button
            type="button"
            onClick={table.undoCellChanges}
            disabled={!canUndo}
          >
            Undo
          </button>
          <button
            type="button"
            onClick={table.redoCellChanges}
            disabled={!canRedo}
          >
            Redo
          </button>
        </div>
      </div>

      <div
        className="demo-performance-grid"
        aria-label="Performance indicators"
      >
        {metricCards.map((metric) => (
          <div key={metric.label}>
            <strong>{metric.value}</strong>
            <span>{metric.label}</span>
          </div>
        ))}
        <LiveFpsMetric />
      </div>
      <p className="demo-metric-note">
        Live measurements from this browser and device. Virtualization keeps
        rendering work proportional to the viewport, not the registry size. FPS
        is a rolling browser animation-frame sample and pauses in background
        tabs.
      </p>

      <div
        className="demo-table-shell"
        style={{ "--gt-table-height": "58vh" } as CSSProperties}
      >
        <table.AppTable>
          <table.Grid aria-label="Biobank registry" theme={themes.light} />
        </table.AppTable>
      </div>
    </div>
  );
}

/** Backwards-compatible export for internal imports created before the scenario rename. */
export const StandardDemoTable = BiobankRegistryDemo;
