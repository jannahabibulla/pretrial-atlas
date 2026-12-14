/** Investigation report as markdown (with ```chart blocks) for the APA PDF renderer. */
import type { CitationRegistry, ReportRef } from "../citations";
import type { Analysis, DatasetMeta } from "./types";

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const r2 = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(2));
const esc = (s: string) => s.replace(/\|/g, "\\|");

export function datasetRef(meta: DatasetMeta): ReportRef {
  const latest = meta.versions[meta.versions.length - 1];
  return {
    kind: "report",
    url: `dataset:${meta.id}`,
    author: meta.organization || "Unpublished institutional records",
    title: meta.name,
    published: latest.uploadedAt.slice(0, 10),
    descriptor: "Unpublished raw data",
    version: meta.versions.length > 1 ? String(latest.n) : null,
  };
}

export function buildInvestigationReport(meta: DatasetMeta, a: Analysis, findings?: string | null) {
  const ref = datasetRef(meta);
  const cite = `[${meta.name}](${ref.url})`;
  const parts: string[] = [];

  parts.push(
    `## Data and Method`,
    `This report analyzes ${a.rows.toLocaleString()} records from ${cite}${meta.description ? `, described as: ${meta.description.replace(/[.\s]+$/, "")}` : ""}. ` +
      `Rates are shares of records with a known outcome; 95% confidence intervals use the Wilson method; rate ratios compare each group with a reference group; ` +
      `chi-square tests check whether outcome rates differ across groups more than chance would explain.` +
      (meta.roles.control ? ` Adjusted ratios hold ${meta.roles.control} constant (Mantel-Haenszel).` : "") +
      ` Groups with fewer than 30 records are flagged as unreliable.`,
  );
  if (a.warnings.length) parts.push(`*Data notes.* ${a.warnings.join(" ")}`);

  if (a.overall) {
    parts.push(`## Overall`, `**${a.outcomeLabel}:** ${pct(a.overall.rate)} (${a.overall.k.toLocaleString()} of ${a.overall.n.toLocaleString()} records).`);
  }

  if (a.disparities.length) {
    parts.push(`## Outcome Rates by Group`);
    for (const d of a.disparities) {
      const groups = d.groups.filter((g) => g.group !== "(missing)");
      const spec = {
        type: "bar",
        title: `${a.outcomeLabel} by ${d.column}`,
        unit: "%",
        series: [{ name: a.outcomeLabel, points: groups.map((g) => ({ x: g.group, y: Math.round(g.rate * 1000) / 10 })) }],
        source: `Reference group: ${d.reference}. Chi-square(${d.df}) = ${d.chiSquare.toFixed(1)}, ${d.pValue < 0.001 ? "p < .001" : `p = ${d.pValue.toFixed(3).replace(/^0/, "")}`}. Data from ${ref.author} (${ref.published!.slice(0, 4)}).`,
      };
      const head = `| Group | n | Rate | 95% CI | Rate ratio |${d.control ? " Adjusted ratio |" : ""}\n|---|---|---|---|---|${d.control ? "---|" : ""}`;
      const rows = d.groups
        .map(
          (g) =>
            `| ${esc(g.group)}${g.group === d.reference ? " (ref.)" : ""}${g.smallSample ? " †" : ""} | ${g.n.toLocaleString()} | ${pct(g.rate)} | ${pct(g.ciLow)}–${pct(g.ciHigh)} | ${r2(g.ratio)} |${d.control ? ` ${r2(g.adjustedRatio)} |` : ""}`,
        )
        .join("\n");
      parts.push(
        "```chart\n" + JSON.stringify(spec) + "\n```",
        `*Table: ${a.outcomeLabel} by ${d.column}*`,
        `${head}\n${rows}`,
        ...(d.groups.some((g) => g.smallSample) ? ["*Note.* † Fewer than 30 records; interpret with caution."] : []),
      );
    }
  }

  if (a.compliance) {
    const c = a.compliance;
    parts.push(
      `## Deadline Compliance`,
      `**${c.label}:** ${pct(c.rate)} of ${c.n.toLocaleString()} records exceeded ${c.thresholdHours} hours (median ${c.medianHours.toFixed(1)} hours; ${c.invalid.toLocaleString()} records lacked usable times).`,
    );
    for (const g of c.byGroup) {
      parts.push(
        `*Table: Records past the ${c.thresholdHours}-hour deadline by ${g.column}*`,
        `| ${esc(g.column)} | n | Past deadline | Median hours |\n|---|---|---|---|\n` +
          g.groups.map((x) => `| ${esc(x.group)} | ${x.n.toLocaleString()} | ${pct(x.rate)} | ${x.medianHours.toFixed(1)} |`).join("\n"),
      );
    }
  }

  if (a.trend && a.trend.overall.length > 1) {
    const t = a.trend;
    const spec = {
      type: "line",
      title: `${a.outcomeLabel} by ${t.interval}`,
      unit: "%",
      series: [{ name: "All records", points: t.overall.map((p) => ({ x: p.period, y: Math.round(p.rate * 1000) / 10 })) }],
    };
    parts.push(`## Trend`, "```chart\n" + JSON.stringify(spec) + "\n```");
  }

  if (a.change) {
    const c = a.change;
    parts.push(
      `## Changes Since Version ${c.from}`,
      `Records changed from ${c.rowsBefore.toLocaleString()} to ${c.rowsAfter.toLocaleString()}.` +
        (c.overallBefore !== null && c.overallAfter !== null ? ` The overall rate moved from ${pct(c.overallBefore)} to ${pct(c.overallAfter)}.` : ""),
      c.shifts.length
        ? `| Group | Before | After | Change (pp) |\n|---|---|---|---|\n` +
            c.shifts.map((s) => `| ${esc(s.column)}: ${esc(s.group)} | ${pct(s.before)} | ${pct(s.after)} | ${s.changePp > 0 ? "+" : ""}${s.changePp.toFixed(1)} |`).join("\n")
        : "No group's rate moved by 5 percentage points or more (groups with at least 30 records).",
    );
  }

  if (findings) {
    parts.push(`## Analyst Findings`, `*Drafted by AI from the aggregate results above and reviewed by the user before use.*`, findings.replace(/^#{1,2} /gm, "### "));
  }

  const extraRefs: CitationRegistry = { [ref.url]: ref };
  return {
    title: `Investigation: ${meta.name}`,
    subtitle: [meta.organization, meta.stateCode].filter(Boolean).join(" · ") || undefined,
    markdown: parts.join("\n\n"),
    extraRefs,
  };
}
