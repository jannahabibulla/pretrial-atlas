/**
 * Builds a full answer to a data question from the site's own figures: findings,
 * charts, tables, reform before/after tests and linked sources (which the PDF
 * export turns into APA citations). No AI involved, so every number is traceable.
 */
import { chartBlock, type ChartSpec } from "../chart-spec";
import { formatValue } from "../format";
import { beforeAfter, beforeAfterMarkdown, formatReformDate, markersFor, pickTestEvent, type ReformEvent } from "../reforms";
import { ALL_STATES } from "../state-meta";
import { FRAMEWORK_LABELS, FRAMEWORK_ORDER, type Metric, type StateLaw, type StateStats } from "../types";
import { SUBS, type Parsed, type Place } from "./parse";

export interface AskData {
  states: StateLaw[];
  stats: Record<string, StateStats>;
  reforms: ReformEvent[];
}

interface Concept {
  id: string;
  name: string;
  match: RegExp;
  /** Preferred keys, best first. */
  primary: RegExp[];
  /** Series that can share a chart (e.g. FTA rates never share one with appearance rates). */
  family?: (baseKey: string) => string;
}

export const CONCEPTS: Concept[] = [
  { id: "jail", name: "Pretrial jail population", match: /pretrial_jail_population|detention_custody_population/, primary: [/^pretrial_jail_population$/, /pretrial_jail_population/] },
  { id: "jail_share", name: "Pretrial share of the jail population", match: /pretrial_share_of_jail_population_pct/, primary: [] },
  { id: "jail_total", name: "Total jail population", match: /^total_jail_population$/, primary: [] },
  { id: "release", name: "Pretrial release rate", match: /release_rate_pct|released_nonmonetary_pct|released_ror_pct|released_nonmonetary_conditions_pct/, primary: [/release_rate_pct$/, /released_nonmonetary_pct$/, /released_ror_pct$/] },
  { id: "bail", name: "Money bail", match: /monetary_bail_set_pct|financial_release_pct|monetary_bail_cases/, primary: [/monetary_bail_set_pct$/, /financial_release_pct$/] },
  {
    id: "detention",
    name: "Pretrial detention",
    match: /detained_pct|detention_rate|remand_pct|detention_motion_grant_rate_pct|detention_motion_filing_rate_pct|detained_until_disposition|initial_decision_detention|defendants_detained|detention_motions_filed|detention_motions_granted/,
    primary: [/^detained_pct$/, /detention_rate/, /detention_motion_grant_rate_pct/, /remand_pct/],
    family: (k) => (/motion/.test(k) ? "motions" : "detained"),
  },
  {
    id: "appearance",
    name: "Court appearance",
    match: /court_appearance_rate_pct|appearance_rate_pct|fta_rate_pct|fta_warrant_pct/,
    primary: [/^court_appearance_rate_pct$/, /^fta_rate_pct$/],
    family: (k) => (/fta/.test(k) && !/without_fta/.test(k) ? "fta" : "appear"),
  },
  {
    id: "rearrest",
    name: "New criminal activity while on release",
    match: /new_criminal_activity_pct|new_indictable_charge_pct|new_dp_charge_pct|public_safety_rate_pct|no_new_\w*pct/,
    primary: [/^new_criminal_activity_pct$/, /new_indictable_charge_pct/],
    family: (k) => (/no_new|public_safety/.test(k) ? "no-new" : "new"),
  },
  {
    id: "volume",
    name: "Case volume",
    match: /defendants_processed|pretrial_interviews|people_booked|felony_cases_filed|pretrial_investigations|arrestees_processed|commitments_processed|supervision_caseload/,
    primary: [],
  },
];

const TOPIC_CONCEPTS: Record<string, string[]> = {
  jail: ["jail", "jail_share"],
  release: ["release"],
  bail: ["bail"],
  detention: ["detention"],
  appearance: ["appearance"],
  rearrest: ["rearrest"],
  volume: ["volume"],
};
/** Shown for a place that lacks a concept (e.g. total jail population when no pretrial count exists). */
const FALLBACK: Record<string, string> = { jail: "jail_total" };
/** Order for answers that name no topic: the headline measures first. */
const OVERVIEW_ORDER = ["jail", "release", "detention", "appearance", "rearrest", "bail"];

const SLOTS = 4;
const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const stateName = (code: string) => ALL_STATES.find((s) => s.code === code)?.name ?? code;
const isRate = (m: Pick<Metric, "unit" | "key">) => m.unit === "percent" || m.unit === "%" || m.key.endsWith("_pct");

/** Splits "nyc_pretrial_jail_population" into its area ("nyc") and base key. */
export function splitKey(key: string): { sub?: string; base: string } {
  const sub = Object.keys(SUBS)
    .sort((a, b) => b.length - a.length)
    .find((s) => key.startsWith(`${s}_`));
  return sub ? { sub, base: key.slice(sub.length + 1) } : { base: key };
}

interface Series {
  place: Place;
  concept: Concept;
  metrics: Metric[];
  label: string;
  family: string;
}

function seriesFor(data: AskData, place: Place, concept: Concept, from: number, to: number) {
  const metrics = data.stats[place.state]?.metrics ?? [];
  const groups = new Map<string, Metric[]>();
  for (const m of metrics) {
    const { sub, base } = splitKey(m.key);
    if (sub !== place.sub || !concept.match.test(base)) continue;
    if (m.year < from || m.year > to) continue;
    const id = `${m.key}|${m.label}`;
    groups.set(id, [...(groups.get(id) ?? []), m]);
  }
  const rank = (ms: Metric[]) => {
    const base = splitKey(ms[0].key).base;
    const i = concept.primary.findIndex((re) => re.test(base));
    return i === -1 ? concept.primary.length : i;
  };
  const list = [...groups.values()]
    .map((ms) => ms.sort((a, b) => a.year - b.year))
    // More years wins, but a preferred measure beats a narrower one unless it has far fewer years;
    // among equals, the larger count is the broader population (e.g. Superior vs. Municipal Court).
    .sort((a, b) => {
      const score = (ms: Metric[]) => ms.length - rank(ms) * 1.5;
      const mean = (ms: Metric[]) => ms.reduce((t, m) => t + m.value, 0) / ms.length;
      return score(b) - score(a) || mean(b) - mean(a) || b[b.length - 1].year - a[a.length - 1].year;
    });
  return list.map(
    (ms): Series => ({
      place,
      concept,
      metrics: ms,
      label: cleanLabel(ms[ms.length - 1].label, place),
      family: `${concept.family?.(splitKey(ms[0].key).base) ?? concept.id}|${isRate(ms[0]) ? "rate" : ms[0].unit}`,
    }),
  );
}

/** Drops a leading "New York City: " when the place is already named next to the label. */
function cleanLabel(label: string, place: Place) {
  const prefixes = [place.label, ...(place.sub ? [SUBS[place.sub].label] : []), "Non-NYC", "Statewide", `${stateName(place.state)} State`, stateName(place.state)];
  for (const p of prefixes) {
    if (label.toLowerCase().startsWith(`${p.toLowerCase()}:`)) return label.slice(p.length + 1).trim().replace(/^\w/, (c) => c.toUpperCase());
  }
  return label;
}

/** Years covered by the site's data, overall. */
export function dataYears(stats: Record<string, StateStats>) {
  const ys = Object.values(stats).flatMap((s) => s.metrics.map((m) => m.year));
  return { min: Math.min(...ys), max: Math.max(...ys) };
}

export function answerQuestion(parsed: Parsed, data: AskData, context?: string): string {
  const { min, max } = dataYears(data.stats);
  if (parsed.wantsCoverage && !parsed.places.length) return coverageAnswer(data);
  if (parsed.frameworkQuery) return frameworkAnswer(parsed, data);
  if (!parsed.places.length) return helpAnswer(data);

  const from = parsed.from ?? min;
  const to = Math.min(parsed.to ?? max, max);
  const parts: string[] = [];
  const names = listJoin(parsed.places.map((p) => p.label));
  const lawOnly = parsed.wantsLaw && !parsed.wantsData;

  if (context) parts.push(`*${context}*`);
  for (const p of parsed.places) if (p.note) parts.push(`*${p.note}*`);

  if (!lawOnly) {
    const conceptIds = parsed.topics.length
      ? [...new Set(parsed.topics.flatMap((t) => TOPIC_CONCEPTS[t] ?? []))]
      : overviewConcepts(data, parsed.places, from, to);
    const sections: string[] = [];
    const findings: string[] = [];
    const missing: string[] = [];
    const sources = new Map<string, string>();
    const tests: string[] = [];
    const substitutions: string[] = [];

    for (const cid of conceptIds) {
      const concept = CONCEPTS.find((c) => c.id === cid)!;
      const chosen: Series[] = [];
      const alternates: Series[] = [];
      for (const place of parsed.places) {
        let found = seriesFor(data, place, concept, from, to);
        let used = concept;
        if (!found.length && FALLBACK[cid]) {
          used = CONCEPTS.find((c) => c.id === FALLBACK[cid])!;
          found = seriesFor(data, place, used, from, to);
        }
        if (!found.length && !place.sub) {
          // No statewide series: use a city/county series from the same state, and say so.
          for (const [sub, def] of Object.entries(SUBS)) {
            if (def.state !== place.state) continue;
            const local = { ...place, sub, label: def.label };
            for (const c of [concept, ...(used !== concept ? [used] : [])]) {
              const f = seriesFor(data, local, c, from, to);
              if (f.length) {
                found = f;
                used = c;
                substitutions.push(`${place.label} has no statewide ${concept.name.toLowerCase()} series in the site's data, so ${def.label} figures are shown for ${place.label}.`);
                break;
              }
            }
            if (found.length) break;
          }
        }
        if (!found.length) {
          // Only report gaps for topics the user asked about, not for overview filler.
          if (parsed.topics.length && !concept.id.endsWith("_share")) {
            const avail = availableConcepts(data, place, from, to);
            missing.push(
              `${place.label} has no ${concept.name.toLowerCase()} figures for ${rangeText(from, to)} in the site's data.${
                avail.length ? ` Available for ${place.label}: ${avail.join(", ")}.` : ""
              }`,
            );
          }
          continue;
        }
        chosen.push(found[0]);
        alternates.push(...found.slice(1, 3));
      }
      if (!chosen.length) continue;

      for (const s of chosen) {
        for (const m of s.metrics) sources.set(m.source.url, m.source.title);
        findings.push(findingLine(s));
        const events = data.reforms.filter((r) => r.state === s.place.state);
        const ev = pickTestEvent(events, s.metrics.map((m) => m.year));
        const t = ev ? beforeAfter(s.metrics, ev) : null;
        if (t) tests.push(beforeAfterMarkdown(t, `${s.place.label} (${s.label})`));
      }
      sections.push(conceptSection(concept, chosen, alternates, data.reforms, from, to));
    }

    const heading = parsed.topics.length
      ? `${conceptIds.map((c) => CONCEPTS.find((x) => x.id === c)!.name).filter((n, i, a) => a.indexOf(n) === i && !/share/.test(n)).join(" and ")}: ${names}, ${rangeText(from, to)}`
      : `${names}: pretrial data, ${rangeText(from, to)}`;
    parts.push(`## ${heading}`);

    if (findings.length) {
      parts.push(
        `### Key findings`,
        [...findings, ...substitutions.map((m) => `**Note:** ${m}`), ...missing.map((m) => `**Not available:** ${m}`)].map((l) => `- ${l}`).join("\n"),
      );
      if (parsed.places.length > 1 && findings.length > 1) {
        parts.push(
          `*How to read this comparison.* Each area publishes its own measures, so definitions differ (for example, a one-day snapshot vs. a yearly average, or different groups of cases). Compare the direction and size of change rather than the raw levels, and check each series' definition below.`,
        );
      }
      parts.push(...sections);
      if (tests.length) parts.push(`### Did the reforms change things?`, ...tests);
    } else {
      parts.push(
        missing.length
          ? missing.join("\n\n")
          : `The site has no figures for ${names} for ${rangeText(from, to)}.`,
      );
    }

    const timeline = data.reforms.filter((r) => parsed.places.some((p) => p.state === r.state) && r.year >= from - 1 && r.year <= to);
    if (timeline.length && (parsed.wantsReform || tests.length)) {
      parts.push(
        `### Reform timeline`,
        timeline
          .map((r) => `- **${stateName(r.state)}, ${formatReformDate(r)}:** ${r.title}.${r.source?.url ? ` ([source](${r.source.url}))` : ""}`)
          .join("\n"),
      );
    }
    if (sources.size) {
      parts.push(`### Sources`, [...sources].map(([url, title]) => `- [${title}](${url})`).join("\n"));
    }
  }

  if (parsed.wantsLaw || (!parsed.topics.length && !parsed.wantsData)) parts.push(lawSection(parsed.places, data));
  parts.push(
    `*Built by Pretrial Atlas's data engine from the official figures loaded on the site. It reports only published numbers and simple calculations on them (changes, averages and the before-and-after test); it does not estimate missing years. Not legal advice.*`,
  );
  return parts.join("\n\n");
}

function conceptSection(concept: Concept, chosen: Series[], alternates: Series[], reforms: ReformEvent[], from: number, to: number) {
  const out: string[] = [`### ${concept.name}`];
  // One chart per family (never mix an FTA rate with an appearance rate, or a count with a rate).
  const families = [...new Set(chosen.map((s) => s.family))];
  for (const fam of families) {
    const group = chosen.filter((s) => s.family === fam);
    for (let i = 0; i < group.length; i += SLOTS) {
      const chunk = group.slice(i, i + SLOTS);
      const unit = chunk[0].metrics[0].unit;
      const rate = isRate(chunk[0].metrics[0]);
      const multi = chunk.length > 1;
      const years = chunk.flatMap((s) => s.metrics.map((m) => m.year));
      const markers = uniqueMarkers(
        chunk.flatMap((s) =>
          markersFor(
            reforms.filter((r) => r.state === s.place.state),
            Math.min(...years),
            Math.max(...years),
            multi && new Set(chunk.map((c) => c.place.state)).size > 1 ? `${s.place.state}: ` : "",
          ),
        ),
      );
      const title = multi ? `${concept.name}, ${listJoin(chunk.map((s) => s.place.label))}` : `${chunk[0].place.label}: ${chunk[0].label}`;
      const spec: ChartSpec = {
        type: Math.max(...chunk.map((s) => s.metrics.length)) >= 3 ? "line" : "bar",
        title,
        unit: rate ? "%" : unit,
        series: chunk.map((s) => ({ name: s.place.label, points: s.metrics.map((m) => ({ x: m.year, y: m.value })) })),
        markers,
      };
      if (Math.max(...chunk.map((s) => s.metrics.length)) > 1) out.push(chartBlock(spec));

      // For counts in areas of very different size, percent change is the fair comparison.
      if (multi && !rate && chunk.every((s) => s.metrics.length >= 2)) {
        out.push(
          chartBlock({
            type: "line",
            title: `${concept.name}: percent change from each area's first year shown`,
            unit: "% change",
            series: chunk.map((s) => ({
              name: s.place.label,
              points: s.metrics.map((m) => ({ x: m.year, y: Number((((m.value - s.metrics[0].value) / s.metrics[0].value) * 100).toFixed(1)) })),
            })),
            markers,
          }),
        );
      }

      // Table: years down, areas across.
      const ys = [...new Set(years)].sort((a, b) => a - b);
      const head = `| Year | ${chunk.map((s) => esc(s.place.label)).join(" | ")} |\n|---|${chunk.map(() => "---").join("|")}|`;
      const rows = ys
        .map((y) => `| ${y} | ${chunk.map((s) => {
          const m = s.metrics.find((x) => x.year === y);
          return m ? formatValue(m) : "–";
        }).join(" | ")} |`)
        .join("\n");
      out.push(`*Table: ${title}, ${rangeText(Math.max(from, ys[0]), Math.min(to, ys[ys.length - 1]))}*`, `${head}\n${rows}`);
      out.push(
        `*Definitions.* ${chunk
          .map((s) => {
            const pages = [...new Set(s.metrics.map((m) => m.source.page).filter(Boolean))].slice(0, 2);
            const srcs = [...new Map(s.metrics.map((m) => [m.source.url, m.source.title])).entries()];
            return `${s.place.label}: ${esc(s.label)}${pages.length ? ` (${pages.join("; ")})` : ""}, from ${srcs.map(([u, t]) => `[${t}](${u})`).join("; ")}.`;
          })
          .join(" ")}`,
      );
    }
  }
  if (alternates.length) {
    out.push(
      `*Related series on the site:* ${alternates
        .map((s) => `${s.place.label}: ${esc(s.label)} (${s.metrics[0].year}–${s.metrics[s.metrics.length - 1].year})`)
        .join("; ")}.`,
    );
  }
  return out.join("\n\n");
}

function uniqueMarkers(ms: { x: number; label: string }[]) {
  const seen = new Set<string>();
  return ms.filter((m) => (seen.has(m.label) ? false : (seen.add(m.label), true))).sort((a, b) => a.x - b.x);
}

function findingLine(s: Series) {
  const first = s.metrics[0];
  const last = s.metrics[s.metrics.length - 1];
  const what = s.label;
  if (first === last) return `**${s.place.label}** (${what}): ${formatValue(last)} in ${last.year}; only one year is available.`;
  const rate = isRate(last);
  const diff = last.value - first.value;
  const change = rate
    ? `${diff >= 0 ? "up" : "down"} ${Math.abs(diff).toFixed(1)} percentage points`
    : first.value
      ? `${diff >= 0 ? "up" : "down"} ${Math.abs((diff / first.value) * 100).toFixed(1)}%`
      : "";
  const peak = s.metrics.reduce((a, b) => (b.value > a.value ? b : a));
  const low = s.metrics.reduce((a, b) => (b.value < a.value ? b : a));
  const extremes =
    s.metrics.length >= 4 && peak !== first && peak !== last
      ? ` It peaked at ${formatValue(peak)} in ${peak.year}.`
      : s.metrics.length >= 4 && low !== first && low !== last
        ? ` Its low point was ${formatValue(low)} in ${low.year}.`
        : "";
  return `**${s.place.label}** (${what}): ${formatValue(first)} in ${first.year} to ${formatValue(last)} in ${last.year}${change ? `, ${change}` : ""}.${extremes}`;
}

function overviewConcepts(data: AskData, places: Place[], from: number, to: number) {
  const has = (p: Place, id: string) => {
    const c = CONCEPTS.find((x) => x.id === id)!;
    if (seriesFor(data, p, c, from, to).length) return true;
    const fb = FALLBACK[id] ? CONCEPTS.find((x) => x.id === FALLBACK[id])! : null;
    const local = Object.entries(SUBS).filter(([, d]) => !p.sub && d.state === p.state).map(([sub, d]) => ({ ...p, sub, label: d.label }));
    return [p, ...local].some((q) => [c, ...(fb ? [fb] : [])].some((cc) => seriesFor(data, q, cc, from, to).length));
  };
  const scored = OVERVIEW_ORDER.map((id) => ({ id, n: places.filter((p) => has(p, id)).length })).filter((x) => x.n > 0);
  // In comparisons, lead with measures most of the places share.
  const need = places.length > 1 ? Math.min(2, places.length) : 1;
  const shared = scored.filter((x) => x.n >= need);
  return (shared.length >= 2 ? shared : scored).slice(0, 3).map((x) => x.id);
}

function availableConcepts(data: AskData, place: Place, from: number, to: number) {
  return CONCEPTS.filter((c) => seriesFor(data, place, c, from, to).length).map((c) => c.name.toLowerCase());
}

function lawSection(places: Place[], data: AskData) {
  const out = [`### The law`];
  const codes = [...new Set(places.map((p) => p.state))];
  for (const code of codes) {
    const law = data.states.find((s) => s.code === code);
    if (!law) {
      out.push(`**${stateName(code)}.** Legal research for this state has not been loaded yet.`);
      continue;
    }
    const lines = [`**${law.name}: ${FRAMEWORK_LABELS[law.framework]}.** ${law.frameworkSummary}`];
    if (law.preventiveDetention) lines.push(`- **Preventive detention:** ${law.preventiveDetention}`);
    if (law.timelines) lines.push(`- **Hearing timelines:** ${law.timelines}`);
    const cites = [...(law.constitution ? [law.constitution] : []), ...law.statutes.slice(0, 2), ...law.courtRules.slice(0, 1)];
    if (cites.length) lines.push(`- **Key provisions:** ${cites.map((c) => (c.url ? `[${c.citation}](${c.url})` : c.citation)).join("; ")}`);
    out.push(lines.join("\n"));
  }
  return out.join("\n\n");
}

function frameworkAnswer(parsed: Parsed, data: AskData) {
  const fws = parsed.frameworkQuery === "all" ? FRAMEWORK_ORDER : [parsed.frameworkQuery as (typeof FRAMEWORK_ORDER)[number]];
  const out = [`## Pretrial release frameworks by state`];
  for (const fw of fws) {
    const list = data.states.filter((s) => s.framework === fw).sort((a, b) => a.name.localeCompare(b.name));
    out.push(`### ${FRAMEWORK_LABELS[fw]} (${list.length})`);
    out.push(
      list.length
        ? list.map((s) => `- **${s.name}:** ${s.frameworkSummary.split(/(?<=\.)\s/)[0]}`).join("\n")
        : "No states in this group.",
    );
  }
  out.push(`*Classifications come from each state's law page on Pretrial Atlas; open a state for its statutes, court rules and sources.*`);
  return out.join("\n\n");
}

function coverageAnswer(data: AskData) {
  const rows = Object.entries(data.stats)
    .filter(([, s]) => s.metrics.length)
    .sort(([a], [b]) => stateName(a).localeCompare(stateName(b)))
    .map(([code, s]) => {
      const ys = s.metrics.map((m) => m.year);
      const areas = [...new Set(s.metrics.map((m) => splitKey(m.key).sub).filter(Boolean))].map((k) => SUBS[k!].label);
      const topics = CONCEPTS.filter((c) => s.metrics.some((m) => c.match.test(splitKey(m.key).base))).map((c) => c.name.toLowerCase());
      return `| ${stateName(code)}${areas.length ? ` (also ${areas.join(", ")})` : ""} | ${s.metrics.length} | ${Math.min(...ys)}–${Math.max(...ys)} | ${topics.join(", ")} |`;
    });
  return [
    `## What data the site has`,
    `*Table: Official pretrial figures loaded, by state*`,
    `| State | Figures | Years | Topics |\n|---|---|---|---|\n${rows.join("\n")}`,
    `Every state has a law page (framework, statutes, court rules and reform timeline), even where no figures are loaded yet.`,
  ].join("\n\n");
}

export function helpAnswer(data: AskData) {
  const withData = Object.entries(data.stats)
    .filter(([, s]) => s.metrics.length)
    .map(([c]) => stateName(c))
    .sort();
  return [
    `I can answer questions about states' pretrial laws and their official statistics. Name one or more states (or New York City, Cook County, Denver or Baltimore), and optionally a topic and a time range. For example:`,
    [
      "- Compare changes in pretrial jail population in New Jersey, New York City and Illinois over the last 10 years",
      "- Did New York's 2020 bail reform change the jail population?",
      "- Release rates in New York City vs. the rest of New York since 2019",
      "- What are the detention hearing deadlines in New Jersey and Illinois?",
      "- Which states have abolished cash bail?",
      "- What data do you have?",
    ].join("\n"),
    `States with official figures loaded: ${listJoin(withData)}. Every state has a law page.`,
  ].join("\n\n");
}

const rangeText = (a: number, b: number) => (a === b ? String(a) : `${a}–${b}`);
function listJoin(xs: string[]) {
  return xs.length <= 1 ? (xs[0] ?? "") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}
