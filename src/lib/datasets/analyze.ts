/**
 * Deterministic analysis of an uploaded institutional dataset. Every number the platform
 * shows (and every number Claude is given to interpret) comes from here, so results are
 * reproducible and auditable.
 */
import { chiSquare, mean, median, wilson } from "./stats";
import { toNumber, toTime } from "./profile";
import type {
  Analysis,
  Compliance,
  Disparity,
  GroupRate,
  MeasureByGroup,
  Roles,
  StoredVersion,
  Trend,
  TrendPoint,
  VersionChange,
} from "./types";

const MAX_GROUPS = 12;
const TREND_GROUPS = 4;
const SMALL_N = 30;
const SHIFT_PP = 5;

type Row = (string | null)[];

function colIndex(t: StoredVersion, name?: string | null) {
  if (!name) return -1;
  return t.columns.indexOf(name);
}

/** 1 / 0 / null (missing) for each row. */
function outcomeOf(t: StoredVersion, roles: Roles): (0 | 1 | null)[] | null {
  const o = roles.outcome;
  const i = colIndex(t, o?.column);
  if (!o || i < 0) return null;
  const pos = new Set(o.positive.map((p) => p.toLowerCase()));
  return t.rows.map((r) => (r[i] === null ? null : pos.has(r[i]!.toLowerCase()) ? 1 : 0));
}

function groupValues(t: StoredVersion, column: string) {
  const i = colIndex(t, column);
  const counts = new Map<string, number>();
  for (const r of t.rows) {
    const v = r[i] ?? "(missing)";
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  const keep = new Set(ordered.slice(0, MAX_GROUPS));
  return {
    label: (r: Row) => {
      const v = r[i] ?? "(missing)";
      return keep.has(v) ? v : "Other";
    },
    folded: Math.max(0, ordered.length - MAX_GROUPS),
  };
}

/** Mantel-Haenszel rate ratio of `group` vs `ref`, stratified by the control column. */
function mhRatio(labels: string[], strata: (string | null)[], y: (0 | 1 | null)[], group: string, ref: string) {
  const s = new Map<string, { ng: number; kg: number; nr: number; kr: number }>();
  labels.forEach((g, i) => {
    if (y[i] === null || strata[i] === null || (g !== group && g !== ref)) return;
    const a = s.get(strata[i]!) ?? { ng: 0, kg: 0, nr: 0, kr: 0 };
    if (g === group) {
      a.ng++;
      a.kg += y[i]!;
    } else {
      a.nr++;
      a.kr += y[i]!;
    }
    s.set(strata[i]!, a);
  });
  let num = 0;
  let den = 0;
  for (const { ng, kg, nr, kr } of s.values()) {
    const N = ng + nr;
    if (!ng || !nr) continue;
    num += (kg * nr) / N;
    den += (kr * ng) / N;
  }
  return den > 0 ? num / den : null;
}

function disparity(
  t: StoredVersion,
  column: string,
  y: (0 | 1 | null)[],
  reference?: string,
  control?: string | null,
): Disparity {
  const { label, folded } = groupValues(t, column);
  const acc = new Map<string, { n: number; k: number }>();
  t.rows.forEach((r, ri) => {
    if (y[ri] === null) return;
    const g = label(r);
    const a = acc.get(g) ?? { n: 0, k: 0 };
    a.n++;
    a.k += y[ri]!;
    acc.set(g, a);
  });
  const entries = [...acc.entries()].sort((a, b) => b[1].n - a[1].n);
  const ref = reference && acc.has(reference) ? reference : entries.find(([g]) => g !== "(missing)")?.[0] ?? entries[0]?.[0];
  const refRate = ref ? acc.get(ref)!.k / acc.get(ref)!.n : 0;
  const groups: GroupRate[] = entries.map(([group, { n, k }]) => {
    const rate = k / n;
    const [ciLow, ciHigh] = wilson(k, n);
    return {
      group,
      n,
      k,
      rate,
      ciLow,
      ciHigh,
      ratio: refRate > 0 ? rate / refRate : null,
      diffPp: (rate - refRate) * 100,
      smallSample: n < SMALL_N,
    };
  });
  const ci = control && control !== column ? colIndex(t, control) : -1;
  if (ci >= 0 && ref) {
    const labels = t.rows.map(label);
    const strata = t.rows.map((r) => r[ci]);
    for (const g of groups) g.adjustedRatio = g.group === ref ? 1 : mhRatio(labels, strata, y, g.group, ref);
  }
  const test = chiSquare(groups.filter((g) => g.group !== "(missing)"));
  return {
    column,
    reference: ref ?? "",
    groups,
    chiSquare: test.stat,
    df: test.df,
    pValue: test.p,
    folded,
    control: ci >= 0 ? control : null,
  };
}

function measureByGroup(t: StoredVersion, column: string, measure: string): MeasureByGroup {
  const mi = colIndex(t, measure);
  const { label } = groupValues(t, column);
  const acc = new Map<string, number[]>();
  for (const r of t.rows) {
    const v = toNumber(r[mi]);
    if (v === null) continue;
    const g = label(r);
    const list = acc.get(g);
    if (list) list.push(v);
    else acc.set(g, [v]);
  }
  return {
    column,
    measure,
    groups: [...acc.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([group, xs]) => ({ group, n: xs.length, median: median(xs), mean: mean(xs) })),
  };
}

function periodOf(ms: number, interval: Trend["interval"]) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  if (interval === "year") return String(y);
  if (interval === "quarter") return `${y}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
  return `${y}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function chooseInterval(times: number[]): Trend["interval"] {
  const span = (Math.max(...times) - Math.min(...times)) / (365.25 * 864e5);
  return span > 4 ? "year" : span > 1.5 ? "quarter" : "month";
}

function rateSeries(keys: (string | null)[], y: (0 | 1 | null)[]): TrendPoint[] {
  const acc = new Map<string, { n: number; k: number }>();
  keys.forEach((p, i) => {
    if (p === null || y[i] === null) return;
    const a = acc.get(p) ?? { n: 0, k: 0 };
    a.n++;
    a.k += y[i]!;
    acc.set(p, a);
  });
  return [...acc.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([period, { n, k }]) => ({ period, n, rate: k / n }));
}

function trend(t: StoredVersion, roles: Roles, y: (0 | 1 | null)[]): Trend | null {
  const di = colIndex(t, roles.date);
  if (di < 0) return null;
  const times = t.rows.map((r) => toTime(r[di]));
  const valid = times.filter((x): x is number => x !== null);
  if (valid.length < 2) return null;
  const interval = chooseInterval(valid);
  const periods = times.map((ms) => (ms === null ? null : periodOf(ms, interval)));
  const byGroup = roles.groups.map((column) => {
    const { label } = groupValues(t, column);
    const labels = t.rows.map(label);
    const counts = new Map<string, number>();
    for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
    const top = [...counts.entries()]
      .map(([g, n]) => ({ g, n }))
      .filter(({ g }) => g !== "(missing)" && g !== "Other")
      .sort((a, b) => b.n - a.n)
      .slice(0, TREND_GROUPS)
      .map(({ g }) => g);
    return {
      column,
      series: top.map((group) => ({
        group,
        points: rateSeries(periods.map((p, i) => (labels[i] === group ? p : null)), y),
      })),
    };
  });
  return { interval, overall: rateSeries(periods, y), byGroup };
}

function compliance(t: StoredVersion, roles: Roles): Compliance | null {
  const d = roles.duration;
  if (!d) return null;
  const si = colIndex(t, d.start);
  const ei = colIndex(t, d.end);
  if (si < 0 || ei < 0) return null;
  const hours: (number | null)[] = t.rows.map((r) => {
    const a = toTime(r[si]);
    const b = toTime(r[ei]);
    if (a === null || b === null || b < a) return null;
    return (b - a) / 36e5;
  });
  const valid = hours.filter((h): h is number => h !== null);
  if (!valid.length) return null;
  const over = (h: number) => h > d.thresholdHours;
  const byGroup = roles.groups.map((column) => {
    const { label } = groupValues(t, column);
    const acc = new Map<string, number[]>();
    t.rows.forEach((r, i) => {
      if (hours[i] === null) return;
      const g = label(r);
      const list = acc.get(g);
      if (list) list.push(hours[i]!);
      else acc.set(g, [hours[i]!]);
    });
    return {
      column,
      groups: [...acc.entries()]
        .sort((a, b) => b[1].length - a[1].length)
        .map(([group, hs]) => ({
          group,
          n: hs.length,
          exceeded: hs.filter(over).length,
          rate: hs.filter(over).length / hs.length,
          medianHours: median(hs),
        })),
    };
  });
  let byPeriod: Compliance["byPeriod"] = [];
  const di = colIndex(t, roles.date ?? d.start);
  if (di >= 0) {
    const times = t.rows.map((r) => toTime(r[di]));
    const vt = times.filter((x): x is number => x !== null);
    if (vt.length > 1) {
      const interval = chooseInterval(vt);
      const ys = hours.map((h) => (h === null ? null : over(h) ? 1 : 0)) as (0 | 1 | null)[];
      byPeriod = rateSeries(times.map((ms) => (ms === null ? null : periodOf(ms, interval))), ys).map((p) => ({
        period: p.period,
        n: p.n,
        rate: p.rate,
      }));
    }
  }
  return {
    label: d.label ?? `${d.start} → ${d.end}`,
    thresholdHours: d.thresholdHours,
    n: valid.length,
    exceeded: valid.filter(over).length,
    rate: valid.filter(over).length / valid.length,
    medianHours: median(valid),
    invalid: hours.length - valid.length,
    byGroup,
    byPeriod,
  };
}

function overallRate(y: (0 | 1 | null)[] | null) {
  if (!y) return null;
  const v = y.filter((x): x is 0 | 1 => x !== null);
  return v.length ? v.reduce<number>((a, b) => a + b, 0) / v.length : null;
}

function versionChange(prev: StoredVersion, cur: StoredVersion, roles: Roles, from: number, to: number): VersionChange {
  const yPrev = outcomeOf(prev, roles);
  const yCur = outcomeOf(cur, roles);
  const shifts: VersionChange["shifts"] = [];
  if (yPrev && yCur) {
    for (const column of roles.groups) {
      if (colIndex(prev, column) < 0 || colIndex(cur, column) < 0) continue;
      const before = new Map(disparity(prev, column, yPrev).groups.map((g) => [g.group, g]));
      for (const g of disparity(cur, column, yCur).groups) {
        const b = before.get(g.group);
        if (!b) continue;
        const changePp = (g.rate - b.rate) * 100;
        if (Math.abs(changePp) >= SHIFT_PP && g.n >= SMALL_N && b.n >= SMALL_N) {
          shifts.push({ column, group: g.group, before: b.rate, after: g.rate, changePp, nAfter: g.n });
        }
      }
    }
  }
  return {
    from,
    to,
    rowsBefore: prev.rows.length,
    rowsAfter: cur.rows.length,
    overallBefore: overallRate(yPrev),
    overallAfter: overallRate(yCur),
    shifts: shifts.sort((a, b) => Math.abs(b.changePp) - Math.abs(a.changePp)),
  };
}

export function analyze(
  cur: StoredVersion,
  roles: Roles,
  version: number,
  prev?: { data: StoredVersion; n: number },
): Analysis {
  const warnings: string[] = [];
  const missingCols = [roles.outcome?.column, ...roles.groups, roles.date, roles.measure, roles.duration?.start, roles.duration?.end]
    .filter((c): c is string => !!c)
    .filter((c) => !cur.columns.includes(c));
  if (missingCols.length) warnings.push(`Columns not found in this version: ${missingCols.join(", ")}`);

  const y = outcomeOf(cur, roles);
  const groups = roles.groups.filter((g) => cur.columns.includes(g));
  let overall: Analysis["overall"] = null;
  if (y) {
    const v = y.filter((x): x is 0 | 1 => x !== null);
    overall = { n: v.length, k: v.reduce<number>((a, b) => a + b, 0), rate: v.length ? v.reduce<number>((a, b) => a + b, 0) / v.length : 0, excludedMissing: y.length - v.length };
    if (overall.excludedMissing > 0) warnings.push(`${overall.excludedMissing.toLocaleString()} rows have no value for the outcome and are excluded from rates.`);
    if (overall.k === 0 || overall.k === overall.n) warnings.push("The outcome is the same for every row; check which values count as the outcome.");
  } else if (roles.outcome) {
    warnings.push("The outcome column was not found.");
  }

  return {
    version,
    rows: cur.rows.length,
    outcomeLabel: roles.outcome ? roles.outcome.label ?? `${roles.outcome.column} = ${roles.outcome.positive.join(" / ")}` : null,
    overall,
    disparities: y ? groups.map((g) => disparity(cur, g, y, roles.reference?.[g], roles.control)) : [],
    measures: roles.measure && cur.columns.includes(roles.measure) ? groups.map((g) => measureByGroup(cur, g, roles.measure!)) : [],
    trend: y ? trend(cur, { ...roles, groups }, y) : null,
    compliance: compliance(cur, { ...roles, groups }),
    change: prev ? versionChange(prev.data, cur, { ...roles, groups }, prev.n, version) : null,
    warnings,
  };
}
