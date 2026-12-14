/**
 * APA 7 reference formatting for the reports, web pages and laws the site cites.
 * Pure functions: used on the server (to build the registry) and in the browser (to build PDFs).
 *
 * - Agency reports:  Author. (Date). *Title* (Report No. X). Publisher. URL
 * - Undated pages:   Author. (n.d.). *Title*. Retrieved Month D, YYYY, from URL
 * - Laws:            APA 7 defers to legal (Bluebook-style) citation: Title, Citation. URL
 */
import type { Metric, StateLaw, StateStats } from "./types";
import type { ReformEvent } from "./reforms";

export interface ReportRef {
  kind: "report";
  url: string;
  title: string;
  author: string;
  published?: string | null; // "2019", "2019-04" or "2019-04-15"
  publisher?: string | null;
  reportNumber?: string | null;
  /** APA bracketed description, e.g. "Data set". */
  descriptor?: string | null;
  version?: string | null;
}
export interface LawRef {
  kind: "law";
  url: string;
  citation: string;
  title?: string;
}
export type Ref = ReportRef | LawRef;
export type CitationRegistry = Record<string, Ref>;

/** A run of reference text; italic marks titles per APA. */
export type Seg = { text: string; italic?: boolean };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function apaDate(published?: string | null) {
  if (!published) return "n.d.";
  const [y, m, d] = published.split("-");
  if (!m) return y;
  return `${y}, ${MONTHS[Number(m) - 1]}${d ? ` ${Number(d)}` : ""}`;
}

export function apaYear(published?: string | null) {
  return published ? published.slice(0, 4) : "n.d.";
}

function retrieved(accessed: Date) {
  return `Retrieved ${MONTHS[accessed.getMonth()]} ${accessed.getDate()}, ${accessed.getFullYear()}, from `;
}

const endPunct = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);

export function apaReference(ref: Ref, accessed: Date): Seg[] {
  if (ref.kind === "law") {
    const head = ref.title ? `${ref.title}, ${ref.citation}` : ref.citation;
    return [{ text: `${endPunct(head)} ${ref.url}` }];
  }
  const segs: Seg[] = [{ text: `${endPunct(ref.author)} (${apaDate(ref.published)}). ` }];
  segs.push({ text: ref.title, italic: true });
  const paren = [ref.version ? `Version ${ref.version}` : null, ref.reportNumber ? `Report No. ${ref.reportNumber}` : null].filter(Boolean);
  segs.push({ text: `${paren.length ? ` (${paren.join(", ")})` : ""}${ref.descriptor ? ` [${ref.descriptor}]` : ""}.` });
  if (ref.publisher && ref.publisher !== ref.author) segs.push({ text: ` ${endPunct(ref.publisher)}` });
  if (/^https?:/.test(ref.url)) {
    // Undated web sources can change, so APA asks for a retrieval date.
    segs.push({ text: ` ${ref.published ? ref.url : `${retrieved(accessed)}${ref.url}`}` });
  }
  return segs;
}

/** Parenthetical in-text citation, e.g. "(New Jersey Judiciary, 2019)". Laws are cited by name in the text. */
export function apaInText(ref: Ref) {
  if (ref.kind === "law") return null;
  return `(${ref.author}, ${apaYear(ref.published)})`;
}

/** Reference for a link we know nothing about: title moves to the author position (APA 7). */
export function unknownRef(url: string, linkText: string): ReportRef {
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {}
  const title = linkText && linkText !== url ? linkText : host;
  return { kind: "report", url, title, author: title, published: null };
}

export function sortKey(ref: Ref) {
  return (ref.kind === "law" ? ref.title ?? ref.citation : ref.author).replace(/^(The|A|An)\s+/i, "").toLowerCase();
}

/** Every source the site knows about, keyed by URL. */
export function buildRegistry(states: StateLaw[], stats: Record<string, StateStats>, reforms: ReformEvent[] = []): CitationRegistry {
  const reg: CitationRegistry = {};
  const publisherOf = (code: string) => states.find((s) => s.code === code)?.statsSources[0]?.publisher;

  for (const s of states) {
    const laws = [...(s.constitution ? [{ ...s.constitution, title: undefined }] : []), ...s.statutes, ...s.courtRules];
    for (const l of laws) {
      if (l.url && !reg[l.url]) reg[l.url] = { kind: "law", url: l.url, citation: l.citation, title: l.title };
    }
    for (const src of s.statsSources) {
      if (src.url && !reg[src.url]) {
        reg[src.url] = { kind: "report", url: src.url, title: src.name, author: src.publisher, published: null };
      }
    }
  }
  for (const [code, st] of Object.entries(stats)) {
    for (const m of st.metrics) addMetricSource(reg, m, publisherOf(code) ?? `${code} courts`);
  }
  for (const r of reforms) {
    const src = r.source;
    if (!src?.url || reg[src.url]) continue;
    reg[src.url] = { kind: "report", url: src.url, title: src.title, author: src.author ?? src.title, published: src.published ?? null };
  }
  return reg;
}

function addMetricSource(reg: CitationRegistry, m: Metric, fallbackAuthor: string) {
  const s = m.source;
  const existing = reg[s.url];
  if (existing?.kind === "report" && existing.published) return;
  reg[s.url] = {
    kind: "report",
    url: s.url,
    title: s.title,
    author: s.author ?? (existing?.kind === "report" ? existing.author : fallbackAuthor),
    published: s.published ?? null,
    publisher: s.publisher ?? null,
    reportNumber: s.reportNumber ?? null,
  };
}
