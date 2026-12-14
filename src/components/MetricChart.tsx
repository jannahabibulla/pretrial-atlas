"use client";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Metric } from "@/lib/types";
import { formatValue } from "@/lib/format";
import { buildMetricReport } from "@/lib/report-markdown";
import { DownloadPdfButton } from "./DownloadPdfButton";
import { MARKER_COLOR, MarkerKey, markerLabel } from "./ReformMarkers";
import { beforeAfter, markersFor, pickTestEvent, type ReformEvent } from "@/lib/reforms";

const SERIES = "#257de0";
const AXIS = { stroke: "#8a8a8a", fontSize: 12 };

/** One metric over time: a line for 3+ years, bars otherwise. Hover tooltip + table view. */
export function MetricChart({
  series,
  stateName,
  pending = false,
  reforms = [],
}: {
  series: Metric[];
  stateName: string;
  pending?: boolean;
  /** This state's reform timeline, drawn as dashed lines. */
  reforms?: ReformEvent[];
}) {
  const [table, setTable] = useState(false);
  // Label and unit come from the newest figure (older ones may carry baseline wording).
  const first = series[series.length - 1];
  const data = series.map((m) => ({ year: m.year, value: m.value, m }));
  const fmt = (v: number) => formatValue({ value: v, unit: first.unit, key: first.key });
  const latest = series[series.length - 1];
  const sources = [...new Map(series.map((m) => [m.source.url, m.source])).values()];
  const line = series.length >= 3;
  const markers = line ? markersFor(reforms, series[0].year, latest.year) : [];
  const event = pickTestEvent(reforms, series.map((m) => m.year));
  const test = event ? beforeAfter(series, event) : null;

  return (
    <figure className="bg-surface border border-rule rounded-xl p-5 flex flex-col">
      <div className="flex items-start justify-between gap-4">
        <figcaption>
          <div className="font-medium text-ink">{first.label}</div>
          <div className="text-xs text-ink-3">
            {first.unit} · {series.length === 1 ? series[0].year : `${series[0].year}–${latest.year}`}
            {pending && <span className="ml-2 text-warn-ink">· unreviewed</span>}
          </div>
        </figcaption>
        <div className="text-right">
          <div className="text-2xl font-semibold tabular-nums">{fmt(latest.value)}</div>
          <div className="text-xs text-ink-3">{latest.year}</div>
        </div>
      </div>

      {table ? (
        <table className="mt-4 text-sm w-full">
          <thead>
            <tr className="text-left text-ink-2 border-b border-rule">
              <th className="py-1.5 font-medium">Year</th>
              <th className="py-1.5 font-medium text-right">Value</th>
              <th className="py-1.5 font-medium pl-4">As of / notes</th>
            </tr>
          </thead>
          <tbody>
            {series.map((m) => (
              <tr key={`${m.year}-${m.value}`} className="border-b border-rule last:border-0">
                <td className="py-1.5 tabular-nums">{m.year}</td>
                <td className="py-1.5 text-right tabular-nums">{fmt(m.value)}</td>
                <td className="py-1.5 pl-4 text-ink-2 text-xs">{[m.asOf, m.notes].filter(Boolean).join(" — ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-48 mt-4">
          <ResponsiveContainer width="100%" height="100%">
            {line ? (
              <LineChart data={data} margin={{ top: 18, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#eeeae2" />
                <XAxis
                  dataKey="year"
                  type="number"
                  domain={[
                    Math.min(series[0].year, ...markers.map((m) => Math.floor(m.x))),
                    Math.max(latest.year, ...markers.map((m) => Math.ceil(m.x))),
                  ]}
                  allowDecimals={false}
                  ticks={data.map((d) => d.year)}
                  tickFormatter={(y) => String(y)}
                  tick={AXIS}
                  tickLine={false}
                  axisLine={{ stroke: "#d6d1c6" }}
                />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={fmt} />
                <Tooltip content={<Tip fmt={fmt} />} cursor={{ stroke: "#8a8a8a", strokeDasharray: "3 3" }} />
                {markers.map((m, i) => (
                  <ReferenceLine key={i} x={m.x} stroke={MARKER_COLOR} strokeDasharray="4 3" label={markerLabel(i + 1)} />
                ))}
                <Line
                  type="linear"
                  dataKey="value"
                  stroke={SERIES}
                  strokeWidth={2}
                  dot={{ r: 4, fill: SERIES, stroke: "#fff", strokeWidth: 2 }}
                  activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }}
                  strokeDasharray={pending ? "5 4" : undefined}
                  isAnimationActive={false}
                />
              </LineChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="35%">
                <CartesianGrid vertical={false} stroke="#eeeae2" />
                <XAxis dataKey="year" tick={AXIS} tickLine={false} axisLine={{ stroke: "#d6d1c6" }} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={fmt} />
                <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: "#f3f0ea" }} />
                <Bar dataKey="value" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {!table && <MarkerKey markers={markers} />}
      {test && (
        <div className="mt-3 rounded-lg bg-[#f6f7f9] px-3 py-2 text-xs text-ink-2">
          <span className="font-medium text-ink">Before vs. after {test.event.title}:</span> {test.verdict}
        </div>
      )}

      <div className="mt-3 flex items-end justify-between gap-4 text-xs">
        <div className="text-ink-3 min-w-0">
          {sources.length === 1 ? (
            <>
              Source:{" "}
              <a href={sources[0].url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                {sources[0].title}
              </a>
            </>
          ) : (
            <details>
              <summary className="cursor-pointer">Sources: {sources.length} official reports</summary>
              <ul className="mt-1 space-y-0.5">
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <div className="shrink-0 flex items-center gap-3">
          <button onClick={() => setTable((t) => !t)} className="text-ink-2 hover:text-ink underline">
            {table ? "Chart" : "Table"}
          </button>
          <DownloadPdfButton
            label="PDF"
            className="inline-flex items-center gap-1 text-ink-2 hover:text-ink underline disabled:opacity-60"
            report={() => ({
              ...buildMetricReport(stateName, series, reforms),
              subtitle: pending ? "Automatically extracted figures, not yet reviewed" : "Official court statistics",
            })}
          />
        </div>
      </div>
    </figure>
  );
}

function Tip({
  active,
  payload,
  fmt,
}: {
  active?: boolean;
  payload?: { payload: { year: string; value: number; m: Metric } }[];
  fmt: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const { m } = payload[0].payload;
  return (
    <div className="bg-ink text-white text-xs rounded-md px-2.5 py-1.5 shadow-lg max-w-64">
      <div className="font-medium tabular-nums">
        {m.year}: {fmt(m.value)}
      </div>
      {m.asOf && <div className="opacity-75">As of {m.asOf}</div>}
      {m.source.page && <div className="opacity-75">Report p. {m.source.page}</div>}
    </div>
  );
}
