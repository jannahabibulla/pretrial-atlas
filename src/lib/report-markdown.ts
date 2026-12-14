/**
 * Builds data reports as markdown (with ```chart blocks) so every report on the site
 * (state reports, single charts, assistant answers) goes through
 * the same PDF renderer. Links to sources become APA in-text citations and references.
 */
import type { Metric, StateLaw, StateStats } from "./types";
import { FRAMEWORK_LABELS } from "./types";
import { formatValue, groupMetrics } from "./format";
import { chartBlock as specBlock } from "./chart-spec";
import { beforeAfter, beforeAfterMarkdown, formatReformDate, markersFor, pickTestEvent, type ReformEvent } from "./reforms";

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

function chartBlock(series: Metric[], title: string, reforms: ReformEvent[]) {
  const unit = series[series.length - 1].unit;
  const line = series.length >= 3;
  return specBlock({
    type: line ? "line" : "bar",
    title,
    unit: unit === "percent" ? "%" : unit,
    series: [{ name: title, points: series.map((m) => ({ x: m.year, y: m.value })) }],
    markers: line ? markersFor(reforms, series[0].year, series[series.length - 1].year) : undefined,
  });
}

/** One metric as an APA figure (chart) plus a titled table and its sources. */
export function metricSection(series: Metric[], reforms: ReformEvent[] = []) {
  const latest = series[series.length - 1];
  const sources = [...new Map(series.map((m) => [m.source.url, m.source])).values()];
  const rows = series
    .map((m) => `| ${m.year} | ${formatValue(m)} | ${esc(m.asOf ?? "")} | ${esc(m.source.page ?? "")} |`)
    .join("\n");
  const notes = [...new Set(series.map((m) => m.notes).filter(Boolean))] as string[];
  const event = pickTestEvent(reforms, series.map((m) => m.year));
  const test = event ? beforeAfter(series, event) : null;
  return [
    chartBlock(series, latest.label, reforms),
    `*Table: ${latest.label}, by year*`,
    `| Year | Value | As of | Report page |\n|---|---|---|---|\n${rows}`,
    `Source${sources.length > 1 ? "s" : ""}: ${sources.map((s) => `[${s.title}](${s.url})`).join("; ")}.`,
    ...(notes.length ? [`*Notes.* ${notes.map(esc).join(" ")}`] : []),
    ...(test ? [beforeAfterMarkdown(test, latest.label)] : []),
  ].join("\n\n");
}

export function buildMetricReport(stateName: string, series: Metric[], reforms: ReformEvent[] = []) {
  return {
    title: `${stateName}: ${series[series.length - 1].label}`,
    markdown: metricSection(series, reforms),
  };
}

export function buildStateReport(name: string, law: StateLaw | null, stats: StateStats | undefined, reforms: ReformEvent[] = []) {
  const parts: string[] = [];
  if (law) {
    parts.push(`## Overview`, `**Framework:** ${FRAMEWORK_LABELS[law.framework]}.`, law.frameworkSummary);
    parts.push(`## Governing Law`);
    if (law.constitution) {
      parts.push(`### Constitutional Right to Bail`, `${link(law.constitution.citation, law.constitution.url)}. ${law.constitution.summary}`);
    }
    if (law.statutes.length) {
      parts.push(`### Statutes`, law.statutes.map((c) => `- ${link(c.citation, c.url)}${c.title ? ` (${c.title})` : ""}: ${c.summary}`).join("\n"));
    }
    if (law.courtRules.length) {
      parts.push(`### Court Rules`, law.courtRules.map((c) => `- ${link(c.citation, c.url)}: ${c.summary}`).join("\n"));
    }
    const facts = [
      ["Preventive detention", law.preventiveDetention],
      ["Hearing timelines", law.timelines],
      ["Risk assessment", law.riskAssessment],
    ].filter(([, v]) => v);
    if (facts.length) parts.push(`### Key Procedures`, facts.map(([k, v]) => `- **${k}:** ${v}`).join("\n"));
    if (reforms.length) {
      parts.push(
        `### Reform Timeline`,
        reforms
          .map((r) => `- **${formatReformDate(r)}:** ${r.description}${r.source?.url ? ` ([source](${r.source.url}))` : ""}`)
          .join("\n"),
      );
    }
  }
  const groups = groupMetrics(stats?.metrics ?? []);
  parts.push(`## Pretrial Statistics`);
  if (stats?.notes) parts.push(`*Comparability note.* ${stats.notes}`);
  if (groups.length) for (const [, series] of groups) parts.push(metricSection(series, reforms));
  else parts.push(`No verified statewide pretrial figures are loaded for ${name}.`);
  if (law?.statsSources.length) {
    parts.push(
      `## Official Data Sources`,
      law.statsSources.map((s) => `- [${s.name}](${s.url}): ${s.notes ?? s.publisher}`).join("\n"),
    );
  }
  return { title: `${name} Pretrial Release: Law and Statistics`, markdown: parts.join("\n\n") };
}

const link = (text: string, url?: string) => (url ? `[${text}](${url})` : text);
