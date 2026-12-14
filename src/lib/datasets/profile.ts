import type { ColumnProfile, ColumnType, Roles, StoredVersion } from "./types";

const BOOL = new Set(["true", "false", "yes", "no", "y", "n", "t", "f", "0", "1"]);
const MAX_TOP = 25;

export function toNumber(v: string | null): number | null {
  if (v === null) return null;
  const s = v.replace(/[$,%\s]/g, "");
  if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return null;
  return Number(s);
}

/** Milliseconds since epoch, or null. Accepts ISO dates/times and M/D/YYYY [h:mm]. */
export function toTime(v: string | null): number | null {
  if (v === null) return null;
  const us = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?$/i);
  if (us) {
    const [, m, d, yy, hh = "0", mm = "0", ss = "0", ap] = us;
    const y = yy.length === 2 ? `20${yy}` : yy;
    let h = Number(hh);
    if (ap?.toLowerCase() === "pm" && h < 12) h += 12;
    if (ap?.toLowerCase() === "am" && h === 12) h = 0;
    return Date.UTC(Number(y), Number(m) - 1, Number(d), h, Number(mm), Number(ss));
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(v)) return null;
  const t = Date.parse(v.length === 10 ? `${v}T00:00:00Z` : v);
  return Number.isNaN(t) ? null : t;
}

function inferType(values: string[], distinct: number, total: number): ColumnType {
  if (!values.length) return "text";
  const sample = values.length > 5000 ? values.filter((_, i) => i % Math.ceil(values.length / 5000) === 0) : values;
  const share = (f: (v: string) => boolean) => sample.filter(f).length / sample.length;
  if (distinct <= 2 && share((v) => BOOL.has(v.toLowerCase())) === 1) return "boolean";
  if (share((v) => toTime(v) !== null) >= 0.95) return "date";
  if (share((v) => toNumber(v) !== null) >= 0.95 && distinct > 12) return "number";
  if (distinct <= Math.max(MAX_TOP, Math.min(60, total * 0.05))) return "category";
  return "text";
}

export function profileTable(t: StoredVersion): ColumnProfile[] {
  return t.columns.map((name, ci) => {
    const counts = new Map<string, number>();
    let missing = 0;
    const values: string[] = [];
    for (const r of t.rows) {
      const v = r[ci];
      if (v === null) {
        missing++;
        continue;
      }
      values.push(v);
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const type = inferType(values, counts.size, t.rows.length);
    const p: ColumnProfile = { name, type, missing, distinct: counts.size };
    if ((type === "category" || type === "boolean") && counts.size <= 60) {
      p.top = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, MAX_TOP)
        .map(([value, count]) => ({ value, count }));
    }
    if (type === "number") {
      const nums = values.map(toNumber).filter((x): x is number => x !== null);
      p.min = Math.min(...nums);
      p.max = Math.max(...nums);
    }
    if (type === "date") {
      const ts = values.map(toTime).filter((x): x is number => x !== null);
      p.min = new Date(Math.min(...ts)).toISOString().slice(0, 10);
      p.max = new Date(Math.max(...ts)).toISOString().slice(0, 10);
    }
    return p;
  });
}

const GROUP_HINTS = /(race|ethnic|hispanic|latin|sex|gender|age.?(group|cat|band|range)|county|district|court|judge|zip|charge.?(level|class|type|degree)|offense.?(level|class|type)|indigen|language|citizen)/i;
const OUTCOME_HINTS = /(detain|release|bail|bond|fta|fail.*appear|appear|rearrest|new.?(charge|arrest)|outcome|decision|disposition|held|remand)/i;
const DATE_HINTS = /(arrest|book|charge|file|offense|incident|event|admi)/i;
const MEASURE_HINTS = /(amount|bail|bond|days|length|los|duration|\$)/i;

/** Keyword-based starting point for column roles; the AI suggestion and the user can refine it. */
export function heuristicRoles(cols: ColumnProfile[]): Roles {
  const cat = cols.filter((c) => c.type === "category" || c.type === "boolean");
  const groups = cat.filter((c) => GROUP_HINTS.test(c.name) && c.distinct >= 2).map((c) => c.name).slice(0, 4);
  const outcomeCol = cat.find((c) => OUTCOME_HINTS.test(c.name) && !groups.includes(c.name) && c.distinct <= 6);
  const positive = outcomeCol?.top
    ?.filter((t) => /^(1|y|yes|true|t|detain|held|denied|fta|remand)/i.test(t.value))
    .map((t) => t.value);
  const dates = cols.filter((c) => c.type === "date");
  const measure = cols.find((c) => c.type === "number" && MEASURE_HINTS.test(c.name));
  return {
    outcome: outcomeCol ? { column: outcomeCol.name, positive: positive?.length ? positive : [outcomeCol.top![0].value] } : null,
    groups,
    date: (dates.find((d) => DATE_HINTS.test(d.name)) ?? dates[0])?.name ?? null,
    measure: measure?.name ?? null,
    duration: null,
  };
}
