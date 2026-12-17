/** One feed of the newest pretrial changes the site knows about, newest first. */
import "server-only";
import { getExtracted, getMergedStats, getMonitor, getReforms } from "./data";
import { formatValue } from "./format";
import { ALL_STATES } from "./state-meta";
import { isPretrial } from "./relevance";

export type UpdateKind = "reform" | "report" | "source" | "review";
export const KIND_LABEL: Record<UpdateKind, string> = {
  reform: "Law or policy change",
  report: "New official data",
  source: "Court website update",
  review: "New report found",
};

export interface Update {
  id: string;
  /** ISO date, possibly year or year-month only. */
  date: string;
  kind: UpdateKind;
  state: string;
  stateName: string;
  title: string;
  summary: string;
  /** Page on this site with more. */
  href: string;
  sourceUrl?: string;
  /** Lines copied from the source, when a website changed. */
  details?: string[];
}

const nameOf = (code: string) => ALL_STATES.find((s) => s.code === code)?.name ?? code;
const clip = (s: string, n = 240) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function formatUpdateDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  if (!m) return String(y);
  const date = new Date(y, m - 1, day || 1);
  return date.toLocaleDateString("en-US", day ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", year: "numeric" });
}

export async function getUpdates(): Promise<{ recent: Update[]; upcoming: Update[] }> {
  const [reforms, stats, monitor, extracted] = await Promise.all([getReforms(), getMergedStats(), getMonitor(), getExtracted()]);
  const out: Update[] = [];

  for (const r of reforms) {
    out.push({
      id: `reform:${r.state}:${r.date}:${r.title}`,
      date: r.exactDate ? r.date : String(r.year),
      kind: "reform",
      state: r.state,
      stateName: nameOf(r.state),
      title: r.title,
      summary: clip(r.description),
      href: `/states/${r.state}`,
      sourceUrl: r.source?.url,
    });
  }

  // Each official report the site draws figures from, dated by its publication.
  for (const [code, s] of Object.entries(stats)) {
    const bySource = new Map<string, typeof s.metrics>();
    for (const m of s.metrics) bySource.set(m.source.url, [...(bySource.get(m.source.url) ?? []), m]);
    for (const [url, ms] of bySource) {
      const published = ms.find((m) => m.source.published)?.source.published;
      if (!published) continue;
      const years = ms.map((m) => m.year);
      const newest = [...ms].sort((a, b) => b.year - a.year)[0];
      const from = Math.min(...years);
      const to = Math.max(...years);
      out.push({
        id: `report:${url}`,
        date: published,
        kind: "report",
        state: code,
        stateName: nameOf(code),
        title: ms[0].source.title,
        summary: `${ms.length} official ${ms.length === 1 ? "figure" : "figures"} (${from === to ? from : `${from}–${to}`}). Newest: ${newest.label}, ${formatValue(newest)} in ${newest.year}.`,
        href: `/states/${code}`,
        sourceUrl: url,
      });
    }
  }

  for (const c of Object.values(monitor)) {
    if (!c.lastChange?.summary) continue;
    // Only keep the parts of a site change that are about pretrial.
    const docs = c.lastChange.newDocuments.filter((d) => isPretrial(d.title, d.url));
    const lines = c.lastChange.added.filter((l) => isPretrial(l));
    const wholeDoc = !c.lastChange.newDocuments.length && !c.lastChange.added.length;
    if (!docs.length && !lines.length && !wholeDoc) continue;
    out.push({
      id: `source:${c.url}:${c.lastChange.at}`,
      date: c.lastChange.at.slice(0, 10),
      kind: "source",
      state: c.stateCode,
      stateName: nameOf(c.stateCode),
      title: c.name,
      summary: wholeDoc ? c.lastChange.summary : pretrialChangeSummary(docs.length, lines.length),
      href: "/monitor",
      sourceUrl: c.url,
      details: [...docs.map((d) => `New report: ${d.title}`), ...lines].slice(0, 6),
    });
  }

  for (const e of extracted) {
    if (e.status === "rejected") continue;
    if (!isPretrial(e.reportTitle, e.documentUrl, ...e.metrics.map((m) => m.label))) continue;
    out.push({
      id: `review:${e.id}`,
      date: e.detectedAt.slice(0, 10),
      kind: "review",
      state: e.stateCode,
      stateName: nameOf(e.stateCode),
      title: e.reportTitle || prettyFileName(e.documentUrl),
      summary: e.status === "pending-review" ? "Figures read from this new report are waiting for review." : "A new report was published on a monitored court site; its figures need to be entered by hand.",
      href: "/monitor",
      sourceUrl: e.documentUrl,
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const sorted = out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { recent: sorted.filter((u) => u.date <= today), upcoming: sorted.filter((u) => u.date > today).reverse() };
}

function pretrialChangeSummary(docs: number, lines: number) {
  const parts = [];
  if (docs) parts.push(`${docs} new pretrial ${docs === 1 ? "report" : "reports"} linked`);
  if (lines) parts.push(`${lines} new ${lines === 1 ? "line" : "lines"} about pretrial`);
  return `${parts.join(" and ")} on this court page.`;
}

/** "sexual-offenses_2026.pdf" -> "Sexual offenses 2026 (PDF)" */
function prettyFileName(url: string) {
  const file = decodeURIComponent(url.split("?")[0].split("/").pop() || "New report");
  const ext = file.match(/\.(\w{2,4})$/)?.[1];
  const base = file.replace(/\.\w{2,4}$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  const nice = base.charAt(0).toUpperCase() + base.slice(1);
  return ext ? `${nice} (${ext.toUpperCase()})` : nice;
}
