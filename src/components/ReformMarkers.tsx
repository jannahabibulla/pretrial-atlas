import type { ChartMarker } from "@/lib/chart-spec";

export const MARKER_COLOR = "#6b6b6b";

/** Numbered key for the dashed reform lines drawn on a chart. */
export function MarkerKey({ markers }: { markers: ChartMarker[] }) {
  if (!markers.length) return null;
  return (
    <ol className="mt-2 space-y-0.5 text-xs text-ink-2">
      {markers.map((m, i) => (
        <li key={i} className="flex gap-1.5">
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-[#6b6b6b] text-[10px] leading-none text-ink">
            {i + 1}
          </span>
          <span>{m.label}</span>
        </li>
      ))}
    </ol>
  );
}

/** recharts label for a reform line: its number in a small circle at the top. */
export function markerLabel(n: number) {
  return function MarkerLabel({ viewBox }: { viewBox?: { x?: number; y?: number } }) {
    const x = viewBox?.x ?? 0;
    const y = (viewBox?.y ?? 0) + 8;
    return (
      <g>
        <circle cx={x} cy={y} r={7} fill="#fff" stroke={MARKER_COLOR} />
        <text x={x} y={y + 3.5} textAnchor="middle" fontSize={10} fill="#191919">
          {n}
        </text>
      </g>
    );
  };
}
