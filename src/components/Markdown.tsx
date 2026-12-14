"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Categorical slots in fixed order (validated adjacent-pair palette).
const SLOTS = ["#257de0", "#f47230", "#00b894", "#f2a600"];
const AXIS = { stroke: "#8a8a8a", fontSize: 12 };

import type { ChartSpec } from "@/lib/chart-spec";
import { MARKER_COLOR, MarkerKey, markerLabel } from "./ReformMarkers";

/** Renders assistant markdown; ```chart blocks become charts. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-legal text-[15px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: (props) => <a {...props} target="_blank" rel="noreferrer" />,
          code({ className, children }) {
            if (className?.includes("language-chart")) return <ChartBlock raw={String(children)} />;
            return <code className={className}>{children}</code>;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function ChartBlock({ raw }: { raw: string }) {
  let spec: ChartSpec;
  try {
    spec = JSON.parse(raw);
    if (!spec.series?.length) throw new Error();
  } catch {
    // Still streaming, or malformed.
    return <div className="my-3 h-56 rounded-lg border border-dashed border-rule grid place-items-center text-xs text-ink-3">Drawing chart…</div>;
  }
  const series = spec.series.slice(0, SLOTS.length);
  const xs = [...new Set(series.flatMap((s) => s.points.map((p) => String(p.x))))].sort();
  // Year axes are numeric so uneven gaps show and reform lines can sit mid-year.
  const yearAxis = spec.type === "line" && xs.every((x) => /^\d{4}$/.test(x));
  const markers = spec.markers ?? [];
  const data = xs.map((x) => {
    const row: Record<string, string | number> = { x: yearAxis ? Number(x) : x };
    for (const s of series) {
      const p = s.points.find((pt) => String(pt.x) === x);
      if (p) row[s.name] = p.y;
    }
    return row;
  });
  const fmt = (v: number) =>
    spec.unit.includes("%") ? `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}%` : v.toLocaleString();
  const many = series.length > 1;

  return (
    <figure className="my-4 rounded-lg border border-rule bg-surface p-4 not-prose">
      <figcaption className="text-sm font-medium text-ink">{spec.title}</figcaption>
      <div className="text-xs text-ink-3">{spec.unit}</div>
      <div className="h-64 mt-2">
        <ResponsiveContainer width="100%" height="100%">
          {spec.type === "bar" ? (
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid vertical={false} stroke="#eeeae2" />
              <XAxis dataKey="x" tick={AXIS} tickLine={false} axisLine={{ stroke: "#d6d1c6" }} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={60} tickFormatter={fmt} />
              <Tooltip formatter={(v) => fmt(Number(v))} cursor={{ fill: "#f3f0ea" }} />
              {many && <Legend wrapperStyle={{ fontSize: 12, color: "#555" }} iconType="square" />}
              {series.map((s, i) => (
                <Bar key={s.name} dataKey={s.name} fill={SLOTS[i]} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
              ))}
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#eeeae2" />
              {yearAxis ? (
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={[
                    Math.min(Number(xs[0]), ...markers.map((m) => Math.floor(m.x))),
                    Math.max(Number(xs[xs.length - 1]), ...markers.map((m) => Math.ceil(m.x))),
                  ]}
                  ticks={xs.map(Number)}
                  tickFormatter={(y) => String(y)}
                  allowDecimals={false}
                  tick={AXIS}
                  tickLine={false}
                  axisLine={{ stroke: "#d6d1c6" }}
                />
              ) : (
                <XAxis dataKey="x" tick={AXIS} tickLine={false} axisLine={{ stroke: "#d6d1c6" }} />
              )}
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={60} tickFormatter={fmt} />
              <Tooltip
                formatter={(v) => fmt(Number(v))}
                labelFormatter={(l) => String(l)}
                cursor={{ stroke: "#8a8a8a", strokeDasharray: "3 3" }}
              />
              {yearAxis &&
                markers.map((m, i) => (
                  <ReferenceLine key={i} x={m.x} stroke={MARKER_COLOR} strokeDasharray="4 3" label={markerLabel(i + 1)} />
                ))}
              {many && <Legend wrapperStyle={{ fontSize: 12, color: "#555" }} iconType="plainline" />}
              {series.map((s, i) => (
                <Line
                  key={s.name}
                  dataKey={s.name}
                  stroke={SLOTS[i]}
                  strokeWidth={2}
                  dot={{ r: 4, fill: SLOTS[i], stroke: "#fff", strokeWidth: 2 }}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {yearAxis && <MarkerKey markers={markers} />}
      {spec.source && <div className="text-xs text-ink-3 mt-2">Source: {spec.source}</div>}
    </figure>
  );
}
