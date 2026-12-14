import type { Metric } from "./types";

const HEADLINE_PRIORITY = [
  "pretrial_jail_population",
  "release_rate_pct",
  "released_nonmonetary_pct",
  "defendants_detained",
  "fta_rate_pct",
];

export function formatValue(m: Pick<Metric, "value" | "unit" | "key">) {
  const pct = m.unit === "%" || m.unit === "percent" || m.key.endsWith("_pct");
  if (pct) return `${m.value.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
  if (m.unit.startsWith("$") || m.unit === "dollars") return `$${m.value.toLocaleString()}`;
  return m.value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

/** The single most informative recent figure for a state, for the map preview. */
export function pickHeadline(metrics: Metric[]) {
  if (!metrics.length) return null;
  // Prefer the most recent year; within it, the most informative metric.
  const newest = Math.max(...metrics.map((m) => m.year));
  const recent = metrics.filter((m) => m.year === newest);
  const rank = (m: Metric) => {
    const i = HEADLINE_PRIORITY.findIndex((k) => m.key.startsWith(k));
    return i === -1 ? HEADLINE_PRIORITY.length : i;
  };
  return [...recent].sort((a, b) => rank(a) - rank(b))[0];
}

/** Groups metrics by key, each series sorted by year. */
export function groupMetrics(metrics: Metric[]) {
  const groups = new Map<string, Metric[]>();
  for (const m of metrics) groups.set(m.key, [...(groups.get(m.key) ?? []), m]);
  for (const list of groups.values()) list.sort((a, b) => a.year - b.year);
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
}
