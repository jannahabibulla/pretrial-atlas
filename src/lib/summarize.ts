/**
 * Extractive summary of a pretrial source, with no AI: it picks the sentences with the most
 * pretrial content and pulls out figures with their surrounding words. Every line it returns is
 * copied from the source, so nothing is invented. Runs in the browser and on the server.
 */
import { ALL_STATES } from "./state-meta";

export const TOPICS = [
  { id: "detention", label: "Pretrial detention", re: /\b(detain\w*|detention|remand\w*|held without bail|denied bail)\b/gi },
  { id: "release", label: "Release and conditions", re: /\b(releas\w+|recognizance|ROR|non-?monetary|conditions of release|supervis\w+|monitoring)\b/gi },
  { id: "bail", label: "Money bail", re: /\b(cash bail|money bail|monetary bail|bail amount|bond\w*|surety|bail schedule)\b/gi },
  { id: "risk", label: "Risk assessment", re: /\b(risk assessment|risk score|PSA|public safety assessment|VPRAI|ORAS|risk tool)\b/gi },
  { id: "fta", label: "Court appearance", re: /\b(failure to appear|failed to appear|FTA|appearance rate|court date|reminder)\b/gi },
  { id: "rearrest", label: "New arrests on release", re: /\b(re-?arrest\w*|new criminal activity|new arrest\w*|NCA|NVCA|recidivism|public safety rate)\b/gi },
  { id: "jail", label: "Jail population", re: /\b(jail population|pretrial population|in custody|incarcerat\w+|jail\w*|average daily population)\b/gi },
  { id: "timelines", label: "Deadlines and speedy trial", re: /\b(speedy trial|within \d+ (hours|days)|first appearance|arraignment|hearing deadline|48 hours|24 hours)\b/gi },
  { id: "disparity", label: "Racial and other disparities", re: /\b(disparit\w+|racial|race|ethnicity|Black|Hispanic|Latino|white defendants)\b/gi },
  { id: "law", label: "Laws and court rules", re: /\b(statute|legislation|bill|act\b|amend\w*|court rule|supreme court order|constitution\w*|effective)\b/gi },
];

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;
const STATE_RE = ALL_STATES.map((s) => ({ ...s, re: new RegExp(`\\b${s.name}\\b`, "g") }));

export interface Figure {
  value: string;
  context: string;
}
export interface Summary {
  title: string;
  words: number;
  overview: string;
  topics: { id: string; label: string; mentions: number }[];
  states: { code: string; name: string; mentions: number }[];
  years: { from: number; to: number } | null;
  keyPoints: string[];
  figures: Figure[];
}

// Words ending in a period that do not end a sentence ("Salerno v. United States", "U.S.", "No. 5").
const ABBREV = /(?:\b(?:v|vs|No|Nos|Mr|Mrs|Ms|Dr|St|Jr|Sr|Inc|Co|Corp|Dept|Gov|Sen|Rep|Gen|Art|Sec|Ch|Vol|ed|al|etc|e\.g|i\.e|cf|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|Ann|Stat|Rev|Ct|Supp|App|Crim|Proc|Ill|Cal|Tex|Ky|Pa|Mass|Wash|Fla|Ga|Va|Md|Mich|Minn|Wis|Ariz|Colo|Conn|Del|Kan|La|Neb|Nev|Okla|Or|Tenn)|\b[A-Z])\.$/;

function sentences(text: string) {
  const parts = text
    // Drop footnote markers such as [23], [a] and [citation needed].
    .replace(/\[(?:\d{1,3}|[a-z]|citation needed|note \d+)\]/gi, "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"(])/);
  const merged: string[] = [];
  for (const part of parts) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && ABBREV.test(prev)) merged[merged.length - 1] = `${prev} ${part}`;
    else merged.push(part);
  }
  return merged
    .map((s) => s.trim().replace(/\.\.$/, "."))
    .filter((s) => s.length >= 40 && s.length <= 420)
    // Drop table rows and lists of numbers: too many digits to read as a sentence.
    .filter((s) => (s.match(/\d/g) ?? []).length / s.length < 0.25)
    // Drop running headers and titles set in capitals.
    .filter((s) => (s.match(/[A-Z]/g) ?? []).length / Math.max(1, (s.match(/[A-Za-z]/g) ?? []).length) < 0.4)
    .filter((s) => !/\bpage \d+ of \d+\b/i.test(s));
}

function topicScore(s: string) {
  return TOPICS.reduce((n, t) => n + Math.min(2, count(s, t.re)), 0);
}

const FIGURE = /(\$?\d{1,3}(?:,\d{3})+|\$?\d+(?:\.\d+)?)\s*(%|percent|percentage points?)?/g;

export function summarize(raw: string, title?: string, maxPoints = 6): Summary {
  const text = raw.replace(/\r/g, "");
  const flat = text.replace(/\s+/g, " ");
  const words = flat.split(" ").filter(Boolean).length;
  const firstLine = text.split("\n").map((l) => l.trim()).find((l) => l.length > 8 && l.length < 160);

  const topics = TOPICS.map((t) => ({ id: t.id, label: t.label, mentions: count(flat, t.re) }))
    .filter((t) => t.mentions > 0)
    .sort((a, b) => b.mentions - a.mentions);
  const states = STATE_RE.map((s) => ({ code: s.code, name: s.name, mentions: count(flat, s.re) }))
    .filter((s) => s.mentions > 0)
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 6);
  const yearList = (flat.match(/\b(19[89]\d|20[0-3]\d)\b/g) ?? []).map(Number);
  const years = yearList.length ? { from: Math.min(...yearList), to: Math.max(...yearList) } : null;

  const all = sentences(text);
  const scored = all.map((s, i) => {
    let score = topicScore(s) * 2;
    if (/\d/.test(s)) score += 1;
    if (/%|percent/i.test(s)) score += 1.5;
    if (/\b(found|increase\w*|decrease\w*|declin\w+|rose|fell|reduc\w+|grew|higher|lower|compared|result\w*)\b/i.test(s)) score += 1.5;
    if (i < all.length * 0.1) score += 1; // opening sentences usually state the purpose
    return { s, i, score };
  });
  const picked: typeof scored = [];
  for (const c of [...scored].sort((a, b) => b.score - a.score)) {
    if (picked.length >= maxPoints || c.score < 3) break;
    const words = new Set(c.s.toLowerCase().split(/\W+/));
    const dup = picked.some((p) => {
      const other = p.s.toLowerCase().split(/\W+/);
      return other.filter((w) => words.has(w)).length / other.length > 0.6;
    });
    if (!dup) picked.push(c);
  }
  const keyPoints = picked.sort((a, b) => a.i - b.i).map((p) => p.s);

  const figures: Figure[] = [];
  const seen = new Set<string>();
  for (const s of all) {
    if (topicScore(s) === 0) continue;
    for (const m of s.matchAll(FIGURE)) {
      const value = m[0].trim();
      const n = Number(m[1].replace(/[$,]/g, ""));
      const isYear = !m[2] && n >= 1900 && n <= 2035 && !m[1].includes(",");
      const before = s.slice(0, m.index);
      const after = s.slice((m.index ?? 0) + m[0].length);
      const isDate = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*$/i.test(before) || /^[/-]\d/.test(after) || /[/-]$/.test(before);
      if (isYear || isDate || (!m[2] && n < 10) || seen.has(value)) continue;
      seen.add(value);
      figures.push({ value, context: s.length > 220 ? `${s.slice(0, 217)}…` : s });
      break;
    }
    if (figures.length >= 8) break;
  }

  const topicText = topics.slice(0, 3).map((t) => t.label.toLowerCase());
  const overview = !words
    ? "No readable text was found."
    : [
        `A ${words.toLocaleString()}-word source${topicText.length ? ` mainly about ${joinList(topicText)}` : " with little pretrial content"}`,
        states.length ? `, mentioning ${joinList(states.slice(0, 3).map((s) => s.name))}` : "",
        years ? `, covering ${years.from === years.to ? years.from : `${years.from} to ${years.to}`}` : "",
        ".",
      ].join("");

  return { title: title || firstLine || "Untitled source", words, overview, topics, states, years, keyPoints, figures };
}

export function joinList(items: string[]) {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Markdown version for the APA PDF renderer. `link` is the source URL, if any. */
export function summaryMarkdown(s: Summary, link?: string) {
  const src = link ? `[${s.title}](${link})` : `*${s.title}*`;
  return [
    `This summary was generated automatically from ${src}. Every key point and figure is quoted directly from the source; check them against the original before citing.`,
    `## Overview`,
    s.overview,
    s.keyPoints.length ? `## Key points\n\n${s.keyPoints.map((k) => `- “${k}”`).join("\n")}` : "",
    s.figures.length ? `## Figures mentioned\n\n*Table: Figures and the sentences they appear in*\n\n| Figure | Context |\n| --- | --- |\n${s.figures.map((f) => `| ${f.value} | ${f.context.replace(/\|/g, "\\|")} |`).join("\n")}` : "",
    s.topics.length ? `## Topics\n\n${s.topics.map((t) => `${t.label} (${t.mentions} mentions)`).join("; ")}.` : "",
    s.states.length ? `## States mentioned\n\n${s.states.map((st) => `${st.name} (${st.mentions})`).join("; ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
