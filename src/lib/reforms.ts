/**
 * Reform timeline and before-and-after tests.
 * Pure functions, safe on the server and in the browser.
 */
import type { ChartMarker } from "./chart-spec";
import { ols, studentTwoSidedP } from "./datasets/stats";
import type { Metric, StateLaw } from "./types";

export interface ReformEvent {
  state: string;
  /** Effective date, YYYY-MM-DD. Year-only entries use YYYY-01-01 with exactDate false. */
  date: string;
  year: number;
  exactDate: boolean;
  title: string;
  description: string;
  /** Big enough to test for a before/after change. */
  major: boolean;
  source?: { title: string; url: string; author?: string; published?: string | null } | null;
}

/** Detailed events (data/reforms.json) plus the year-only list on each state's law page. */
export function mergeReforms(states: StateLaw[], detailed: ReformEvent[]): ReformEvent[] {
  const out = [...detailed];
  for (const s of states) {
    const mine = detailed.filter((e) => e.state === s.code);
    for (const r of s.recentReforms) {
      // Skip year-only entries a detailed event already covers.
      if (mine.some((e) => e.year === r.year)) continue;
      out.push({
        state: s.code,
        date: `${r.year}-01-01`,
        year: r.year,
        exactDate: false,
        title: shortTitle(r.description),
        description: r.description,
        major: false,
        source: null,
      });
    }
  }
  return out.sort((a, b) => a.state.localeCompare(b.state) || a.date.localeCompare(b.date));
}

const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

export function formatReformDate(e: ReformEvent) {
  if (!e.exactDate) return String(e.year);
  const [y, m, d] = e.date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** Fractional-year position for chart markers. */
export function reformX(e: ReformEvent) {
  if (!e.exactDate) return e.year;
  const [y, m, d] = e.date.split("-").map(Number);
  return Number((y + (m - 1 + (d - 1) / 30) / 12).toFixed(2));
}

export function markersFor(events: ReformEvent[], fromYear: number, toYear: number, prefix = ""): ChartMarker[] {
  return events
    .filter((e) => e.year >= fromYear && e.year <= toYear + 1)
    .filter((e) => e.major || e.exactDate)
    .map((e) => ({ x: reformX(e), label: `${prefix}${e.title} (${formatReformDate(e)})` }));
}

/** The reform to test a series against: the latest major one with data on both sides. */
export function pickTestEvent(events: ReformEvent[], years: number[]) {
  const candidates = events.filter((e) => e.major).filter((e) => {
    const { pre, post } = splitYears(e, years);
    return pre.length > 0 && post.length > 0;
  });
  return candidates[candidates.length - 1] ?? null;
}

/**
 * Annual figures are calendar-year totals or year-end counts. A reform in effect by
 * March counts its own year as "after"; one taking effect later makes that year a
 * transition year, left out of both sides.
 */
export function splitYears(e: ReformEvent, years: number[]) {
  const month = Number(e.date.slice(5, 7));
  const firstPost = month <= 3 ? e.year : e.year + 1;
  return {
    pre: years.filter((y) => y < e.year),
    transition: years.filter((y) => y >= e.year && y < firstPost),
    post: years.filter((y) => y >= firstPost),
  };
}

export interface BeforeAfter {
  event: ReformEvent;
  unit: string;
  pre: { year: number; value: number }[];
  post: { year: number; value: number }[];
  transitionYears: number[];
  preMean: number;
  postMean: number;
  /** Percent change for counts; percentage-point change for rates. */
  change: number;
  changeKind: "percent" | "points";
  lastPre: { year: number; value: number };
  latestPost: { year: number; value: number };
  /** Interrupted time series (segmented regression), when there are at least 3 years on each side. */
  its: null | { levelChange: number; levelP: number; trendChange: number; trendP: number; df: number };
  verdict: string;
  caveats: string[];
}

const isRate = (m: Pick<Metric, "unit" | "key">) => m.unit === "percent" || m.unit === "%" || m.key.endsWith("_pct");

export function beforeAfter(series: Metric[], event: ReformEvent): BeforeAfter | null {
  const byYear = new Map(series.map((m) => [m.year, m.value]));
  const years = [...byYear.keys()].sort((a, b) => a - b);
  const { pre, post, transition } = splitYears(event, years);
  if (!pre.length || !post.length) return null;
  const rate = isRate(series[0]);
  const pts = (ys: number[]) => ys.map((year) => ({ year, value: byYear.get(year)! }));
  const P = pts(pre);
  const Q = pts(post);
  const mean = (a: { value: number }[]) => a.reduce((s, p) => s + p.value, 0) / a.length;
  const preMean = mean(P);
  const postMean = mean(Q);
  const change = rate ? postMean - preMean : preMean === 0 ? NaN : ((postMean - preMean) / preMean) * 100;

  let its: BeforeAfter["its"] = null;
  if (P.length >= 3 && Q.length >= 3) {
    // value = b0 + b1*t + b2*after + b3*(years since reform, after only)
    const t0 = post[0];
    const rows = [...P, ...Q];
    const fit = ols(
      rows.map((r) => [1, r.year - t0, r.year >= t0 ? 1 : 0, r.year >= t0 ? r.year - t0 : 0]),
      rows.map((r) => r.value),
    );
    if (fit) {
      const p = (i: number) => (fit.se[i] > 0 ? studentTwoSidedP(fit.beta[i] / fit.se[i], fit.df) : 1);
      its = { levelChange: fit.beta[2], levelP: p(2), trendChange: fit.beta[3], trendP: p(3), df: fit.df };
    }
  }

  const fmt = (v: number) => (rate ? `${v.toFixed(1)}%` : Math.round(v).toLocaleString());
  const dir = change < 0 ? "lower" : "higher";
  const size = rate ? `${Math.abs(change).toFixed(1)} percentage points` : `${Math.abs(change).toFixed(0)}%`;
  let verdict = `After the reform, the average was ${size} ${dir} (${fmt(preMean)} before vs. ${fmt(postMean)} after).`;
  if (its) {
    verdict +=
      its.levelP < 0.05
        ? ` An interrupted time-series test finds a statistically significant shift when the reform took effect (${pFmt(its.levelP)}).`
        : ` An interrupted time-series test does not find a statistically significant shift at the reform (${pFmt(its.levelP)}), so the difference may reflect the existing trend or year-to-year variation.`;
  } else {
    verdict += ` There are too few years on ${P.length < 3 ? "the before" : "the after"} side (${Math.min(P.length, Q.length)}) for a statistical test, so treat this as descriptive only.`;
  }

  const caveats: string[] = [];
  const allYears = [...pre, ...post];
  if (allYears.some((y) => y === 2020 || y === 2021)) {
    caveats.push("2020-2021 includes the COVID-19 pandemic, when jail admissions and court operations changed sharply for reasons unrelated to bail law.");
  }
  if (transition.length) caveats.push(`${transition.join(", ")} is treated as a transition year (the reform took effect mid-year) and left out of both averages.`);
  caveats.push("A before-and-after difference shows what changed, not why: other policies, crime trends and reporting changes happened over the same years.");

  return {
    event,
    unit: series[0].unit,
    pre: P,
    post: Q,
    transitionYears: transition,
    preMean,
    postMean,
    change,
    changeKind: rate ? "points" : "percent",
    lastPre: P[P.length - 1],
    latestPost: Q[Q.length - 1],
    its,
    verdict,
    caveats,
  };
}

export const pFmt = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`);

/** Markdown paragraph for a before/after result, with the reform's source linked. */
export function beforeAfterMarkdown(r: BeforeAfter, subject: string) {
  const src = r.event.source?.url ? ` ([source](${r.event.source.url}))` : "";
  const lines = [
    `**Before and after: ${r.event.title} (${formatReformDate(r.event)})${src}.** ${subject}: ${r.verdict}`,
  ];
  if (r.its) {
    const unit = r.changeKind === "points" ? " percentage points" : "";
    lines.push(
      `*Test details.* Segmented regression on ${r.pre.length} years before and ${r.post.length} after (df = ${r.its.df}): estimated level shift ${signed(r.its.levelChange)}${unit} (${pFmt(r.its.levelP)}), change in yearly trend ${signed(r.its.trendChange)}${unit} per year (${pFmt(r.its.trendP)}). With this few annual points the test has little power.`,
    );
  }
  lines.push(`*Caveats.* ${r.caveats.join(" ")}`);
  return lines.join("\n\n");
}

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}`;

// Periods that don't end a clause: "P.A. 101-652", "Rowe v. Raoul", "Sept. 18", "N.J. Const. art. I".
const NOT_END = /(?:\b(?:v|vs|No|St|Const|art|Art|ch|Ch|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|Gov|Sen|Rep)|\b[A-Z])\.$/;

/** First clause of a reform description, cut at a word boundary, for use as a short title. */
export function shortTitle(description: string, max = 90) {
  let clause = description;
  const end = /[.;:](?=\s|$)/g;
  for (let m = end.exec(description); m; m = end.exec(description)) {
    if (m[0] === "." && NOT_END.test(description.slice(0, m.index + 1))) continue;
    clause = description.slice(0, m.index);
    break;
  }
  clause = clause.trim();
  if (clause.length <= max) return clause;
  return `${clause.slice(0, clause.lastIndexOf(" ", max - 1)).replace(/[,;:\s]+$/, "")}…`;
}
