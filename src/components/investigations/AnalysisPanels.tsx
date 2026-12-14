"use client";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analysis, Compliance, Disparity, MeasureByGroup, Trend } from "@/lib/datasets/types";

const SLOTS = ["#257de0", "#f47230", "#00b894", "#f2a600"];
const AXIS = { stroke: "#8a8a8a", fontSize: 12 };
const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
const ratio = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(2));
const pval = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`);

function Card({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="bg-surface border border-rule rounded-xl p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h3 className="text-lg font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function OverviewTiles({ a }: { a: Analysis }) {
  const tiles = [
    { label: "Records (latest version)", value: a.rows.toLocaleString() },
    { label: a.outcomeLabel ?? "Outcome", value: a.overall ? pct(a.overall.rate) : "Not set", sub: a.overall ? `${a.overall.k.toLocaleString()} of ${a.overall.n.toLocaleString()}` : undefined },
    {
      label: "Largest group gap",
      value: (() => {
        const all = a.disparities.flatMap((d) => d.groups.filter((g) => !g.smallSample && g.ratio !== null).map((g) => g.ratio!));
        return all.length ? `${Math.max(...all).toFixed(2)}×` : "—";
      })(),
      sub: "highest rate ratio vs. reference (n ≥ 30)",
    },
    a.compliance
      ? { label: `Past ${a.compliance.thresholdHours}-hour deadline`, value: pct(a.compliance.rate), sub: a.compliance.label }
      : { label: "Deadline check", value: "Not set" },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="bg-surface border border-rule rounded-xl p-4">
          <div className="text-xs text-ink-3">{t.label}</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{t.value}</div>
          {t.sub && <div className="text-xs text-ink-3 mt-0.5">{t.sub}</div>}
        </div>
      ))}
    </div>
  );
}

export function DisparityCard({ d, overall, measure }: { d: Disparity; overall?: number; measure?: MeasureByGroup }) {
  const [table, setTable] = useState(false);
  const data = d.groups
    .filter((g) => g.group !== "(missing)")
    .map((g) => ({ ...g, pctRate: g.rate * 100, err: [(g.rate - g.ciLow) * 100, (g.ciHigh - g.rate) * 100] }));
  const sig = d.pValue < 0.05;
  return (
    <Card
      title={`By ${d.column}`}
      aside={
        <div className="text-xs text-ink-2 flex items-center gap-3">
          <span>
            χ²({d.df}) = {d.chiSquare.toFixed(1)}, {pval(d.pValue)}{" "}
            <span className={sig ? "text-accent font-medium" : "text-ink-3"}>
              {sig ? "· differences unlikely to be chance" : "· not statistically distinguishable"}
            </span>
          </span>
          <button onClick={() => setTable((t) => !t)} className="underline">
            {table ? "Chart" : "Table"}
          </button>
        </div>
      }
    >
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-2 border-b border-rule">
                <th className="py-1.5 font-medium">Group</th>
                <th className="py-1.5 font-medium text-right">n</th>
                <th className="py-1.5 font-medium text-right">Rate</th>
                <th className="py-1.5 font-medium text-right">95% CI</th>
                <th className="py-1.5 font-medium text-right">vs. ref (pp)</th>
                <th className="py-1.5 font-medium text-right">Rate ratio</th>
                {d.control && <th className="py-1.5 font-medium text-right">Adjusted ratio</th>}
                {measure && <th className="py-1.5 font-medium text-right">Median {measure.measure}</th>}
              </tr>
            </thead>
            <tbody>
              {d.groups.map((g) => (
                <tr key={g.group} className="border-b border-rule last:border-0 tabular-nums">
                  <td className="py-1.5">
                    {g.group}
                    {g.group === d.reference && <span className="text-ink-3 text-xs"> (reference)</span>}
                    {g.smallSample && <span className="text-warn-ink text-xs"> · small n</span>}
                  </td>
                  <td className="py-1.5 text-right">{g.n.toLocaleString()}</td>
                  <td className="py-1.5 text-right">{pct(g.rate)}</td>
                  <td className="py-1.5 text-right text-ink-2">
                    {pct(g.ciLow)}–{pct(g.ciHigh)}
                  </td>
                  <td className="py-1.5 text-right">{g.diffPp === null ? "—" : `${g.diffPp > 0 ? "+" : ""}${g.diffPp.toFixed(1)}`}</td>
                  <td className="py-1.5 text-right font-medium">{ratio(g.ratio)}</td>
                  {d.control && <td className="py-1.5 text-right">{ratio(g.adjustedRatio)}</td>}
                  {measure && (
                    <td className="py-1.5 text-right">
                      {(() => {
                        const m = measure.groups.find((x) => x.group === g.group);
                        return m ? `${m.median.toLocaleString()} (n=${m.n})` : "—";
                      })()}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {d.control && (
            <p className="text-xs text-ink-3 mt-2">
              Adjusted ratio: Mantel-Haenszel rate ratio holding {d.control} constant. A ratio that stays far from 1 after
              adjustment is not explained by {d.control}.
            </p>
          )}
        </div>
      ) : (
        <div style={{ height: Math.max(140, data.length * 38 + 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 18, right: 40, left: 8, bottom: 4 }} barCategoryGap="30%">
              <CartesianGrid horizontal={false} stroke="#eeeae2" />
              <XAxis type="number" tick={AXIS} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} domain={[0, "auto"]} />
              <YAxis
                type="category"
                dataKey="group"
                tick={AXIS}
                width={130}
                tickLine={false}
                axisLine={{ stroke: "#d6d1c6" }}
                tickFormatter={(g) => (g === d.reference ? `${g} (ref)` : g)}
              />
              {overall !== undefined && (
                <ReferenceLine x={overall * 100} stroke="#555" strokeDasharray="4 3" label={{ value: "overall", position: "top", fontSize: 11, fill: "#555" }} />
              )}
              <Tooltip
                cursor={{ fill: "#f3f0ea" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const g = payload[0].payload as (typeof data)[number];
                  return (
                    <div className="bg-ink text-white text-xs rounded-md px-2.5 py-1.5 shadow-lg">
                      <div className="font-medium">{g.group}</div>
                      <div>
                        {pct(g.rate)} ({g.k.toLocaleString()} of {g.n.toLocaleString()})
                      </div>
                      <div className="opacity-75">
                        95% CI {pct(g.ciLow)}–{pct(g.ciHigh)}
                      </div>
                      <div className="opacity-75">
                        Ratio vs. {d.reference}: {ratio(g.ratio)}
                        {d.control ? ` · adjusted ${ratio(g.adjustedRatio)}` : ""}
                      </div>
                      {g.smallSample && <div className="text-[#ffd77a]">Small sample (n &lt; 30)</div>}
                    </div>
                  );
                }}
              />
              <Bar dataKey="pctRate" fill={SLOTS[0]} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
                <ErrorBar dataKey="err" width={5} strokeWidth={1.5} stroke="#191919" direction="x" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {d.folded > 0 && <p className="text-xs text-ink-3 mt-2">{d.folded} smaller categories are combined as “Other”.</p>}
    </Card>
  );
}

function periodsToRows(series: { name: string; points: { period: string; rate: number; n: number }[] }[]) {
  const periods = [...new Set(series.flatMap((s) => s.points.map((p) => p.period)))].sort();
  return periods.map((period) => {
    const row: Record<string, string | number> = { period };
    for (const s of series) {
      const p = s.points.find((x) => x.period === period);
      if (p) {
        row[s.name] = Math.round(p.rate * 1000) / 10;
        row[`${s.name}__n`] = p.n;
      }
    }
    return row;
  });
}

export function TrendCard({ t, outcomeLabel }: { t: Trend; outcomeLabel: string }) {
  const [view, setView] = useState<string>("overall");
  const series =
    view === "overall"
      ? [{ name: "All records", points: t.overall }]
      : (t.byGroup.find((g) => g.column === view)?.series ?? []).map((s) => ({ name: s.group, points: s.points }));
  const rows = periodsToRows(series);
  return (
    <Card
      title={`${outcomeLabel} over time`}
      aside={
        <select value={view} onChange={(e) => setView(e.target.value)} className="border border-rule rounded-md px-2 py-1 text-sm bg-surface">
          <option value="overall">All records</option>
          {t.byGroup.map((g) => (
            <option key={g.column} value={g.column}>
              By {g.column}
            </option>
          ))}
        </select>
      }
    >
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#eeeae2" />
            <XAxis dataKey="period" tick={AXIS} tickLine={false} axisLine={{ stroke: "#d6d1c6" }} minTickGap={16} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              cursor={{ stroke: "#8a8a8a", strokeDasharray: "3 3" }}
              formatter={(v, name, item) => [`${v}% (n=${(item.payload as Record<string, number>)[`${name}__n`]})`, name]}
            />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />}
            {series.map((s, i) => (
              <Line
                key={s.name}
                dataKey={s.name}
                stroke={SLOTS[i]}
                strokeWidth={2}
                dot={{ r: 3, fill: SLOTS[i], stroke: "#fff", strokeWidth: 1.5 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-ink-3 mt-2">
        By {t.interval}. {view !== "overall" && "Up to the four largest groups are shown. "}Periods with few records swing widely; hover for n.
      </p>
    </Card>
  );
}

export function ComplianceCard({ c }: { c: Compliance }) {
  const [col, setCol] = useState(c.byGroup[0]?.column ?? "");
  const groups = c.byGroup.find((g) => g.column === col)?.groups ?? [];
  return (
    <Card title={`Deadline compliance: ${c.label}`}>
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <div>
          <div className="text-xs text-ink-3">Past {c.thresholdHours} hours</div>
          <div className="text-2xl font-semibold tabular-nums">{pct(c.rate)}</div>
          <div className="text-xs text-ink-3">
            {c.exceeded.toLocaleString()} of {c.n.toLocaleString()} records
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-3">Median elapsed time</div>
          <div className="text-2xl font-semibold tabular-nums">{c.medianHours.toFixed(1)} h</div>
        </div>
        <div>
          <div className="text-xs text-ink-3">Records without usable times</div>
          <div className="text-2xl font-semibold tabular-nums">{c.invalid.toLocaleString()}</div>
        </div>
      </div>
      {c.byGroup.length > 0 && (
        <>
          <div className="flex items-center gap-2 text-sm mb-2">
            <span className="text-ink-2">Break down by</span>
            <select value={col} onChange={(e) => setCol(e.target.value)} className="border border-rule rounded-md px-2 py-1 bg-surface">
              {c.byGroup.map((g) => (
                <option key={g.column}>{g.column}</option>
              ))}
            </select>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-2 border-b border-rule">
                <th className="py-1.5 font-medium">Group</th>
                <th className="py-1.5 font-medium text-right">n</th>
                <th className="py-1.5 font-medium text-right">Past deadline</th>
                <th className="py-1.5 font-medium text-right">Median hours</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.group} className="border-b border-rule last:border-0 tabular-nums">
                  <td className="py-1.5">{g.group}</td>
                  <td className="py-1.5 text-right">{g.n.toLocaleString()}</td>
                  <td className="py-1.5 text-right font-medium">{pct(g.rate)}</td>
                  <td className="py-1.5 text-right">{g.medianHours.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}

export function ChangesCard({ a }: { a: Analysis }) {
  const c = a.change;
  if (!c) {
    return (
      <p className="text-sm text-ink-2">
        Upload a newer extract of this dataset to see what changed: record counts, overall rates, and any group whose rate
        moved by 5 percentage points or more.
      </p>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-ink-3">Records, v{c.from} → v{c.to}</div>
          <div className="text-xl font-semibold tabular-nums">
            {c.rowsBefore.toLocaleString()} → {c.rowsAfter.toLocaleString()}
          </div>
        </div>
        {c.overallBefore !== null && c.overallAfter !== null && (
          <div>
            <div className="text-xs text-ink-3">{a.outcomeLabel}</div>
            <div className="text-xl font-semibold tabular-nums">
              {pct(c.overallBefore)} → {pct(c.overallAfter)}{" "}
              <span className="text-sm text-ink-2">
                ({((c.overallAfter - c.overallBefore) * 100 > 0 ? "+" : "") + ((c.overallAfter - c.overallBefore) * 100).toFixed(1)} pp)
              </span>
            </div>
          </div>
        )}
      </div>
      {c.shifts.length ? (
        <table className="w-full">
          <thead>
            <tr className="text-left text-ink-2 border-b border-rule">
              <th className="py-1.5 font-medium">Group</th>
              <th className="py-1.5 font-medium text-right">Before</th>
              <th className="py-1.5 font-medium text-right">After</th>
              <th className="py-1.5 font-medium text-right">Change</th>
            </tr>
          </thead>
          <tbody>
            {c.shifts.map((s) => (
              <tr key={`${s.column}-${s.group}`} className="border-b border-rule last:border-0 tabular-nums">
                <td className="py-1.5">
                  {s.column}: {s.group}
                </td>
                <td className="py-1.5 text-right">{pct(s.before)}</td>
                <td className="py-1.5 text-right">{pct(s.after)}</td>
                <td className="py-1.5 text-right font-medium">
                  {s.changePp > 0 ? "▲ +" : "▼ "}
                  {s.changePp.toFixed(1)} pp
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-ink-2">No group&apos;s rate moved by 5 percentage points or more (among groups with n ≥ 30).</p>
      )}
    </div>
  );
}
