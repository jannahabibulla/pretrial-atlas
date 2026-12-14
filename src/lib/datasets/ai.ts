import "server-only";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { FALLBACK_BETA, LEGAL_DISCLAIMER, MODEL, getClient } from "../claude";
import { getState } from "../data";
import type { Analysis, ColumnProfile, DatasetMeta, Roles } from "./types";

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/**
 * What Claude sees about a dataset: column summaries and aggregate results only.
 * Individual records never leave the server.
 */
export async function datasetContext(meta: DatasetMeta, profile: ColumnProfile[], analysis: Analysis) {
  const law = meta.stateCode ? await getState(meta.stateCode) : null;
  return JSON.stringify({
    dataset: {
      name: meta.name,
      description: meta.description,
      organization: meta.organization,
      state: meta.stateCode,
      versions: meta.versions.map((v) => ({ n: v.n, uploadedAt: v.uploadedAt.slice(0, 10), rows: v.rowCount, note: v.note })),
    },
    columns: profile.map((c) => ({ name: c.name, type: c.type, missing: c.missing, distinct: c.distinct, values: c.top?.slice(0, 15), min: c.min, max: c.max })),
    roles: meta.roles,
    results: {
      ...analysis,
      disparities: analysis.disparities.map((d) => ({
        ...d,
        chiSquare: r3(d.chiSquare),
        groups: d.groups.map((g) => ({
          group: g.group,
          n: g.n,
          k: g.k,
          rate: r3(g.rate),
          ci95: [r3(g.ciLow), r3(g.ciHigh)],
          ratio: g.ratio === null ? null : r3(g.ratio),
          adjustedRatio: g.adjustedRatio == null ? undefined : r3(g.adjustedRatio),
          diffPp: g.diffPp === null ? null : Math.round(g.diffPp * 10) / 10,
          smallSample: g.smallSample || undefined,
        })),
      })),
    },
    stateLaw: law && {
      name: law.name,
      framework: law.framework,
      frameworkSummary: law.frameworkSummary,
      timelines: law.timelines,
      preventiveDetention: law.preventiveDetention,
      riskAssessment: law.riskAssessment,
      statutes: law.statutes.map((s) => ({ citation: s.citation, title: s.title, url: s.url })),
      courtRules: law.courtRules.map((s) => ({ citation: s.citation, url: s.url })),
    },
  });
}

export const ANALYST_RULES = `You are an oversight analyst on Pretrial Atlas, helping users investigate how pretrial policy is implemented using institutional data they uploaded.

You receive column summaries and results computed by the platform's statistics engine (rates, Wilson 95% CIs, rate ratios vs. a reference group, Mantel-Haenszel ratios adjusted for a control factor, chi-square tests, trends, deadline compliance, and changes between uploaded versions). You never see individual records.

Rules:
- Use only the numbers in the results. Never invent, estimate or recompute figures. Quote them with their n.
- Separate what the data shows from interpretation. A disparity is a difference in outcomes between groups; it is not by itself proof of bias or discrimination. Name plausible explanations the data cannot rule out (charge severity, criminal history, risk score, missing variables) and say which ones the adjusted ratio already accounts for.
- Treat groups flagged smallSample (n < 30) and wide confidence intervals as unreliable.
- A chi-square p-value below 0.05 means the differences across groups are unlikely to be chance alone; it says nothing about size. Lead with effect size (rate ratio, percentage points).
- When state law is provided, relate findings to it (e.g. hearing deadlines vs. the compliance results), citing the statute or rule.
- Recommend concrete next steps: data to request, variables to control for, cases to review.
- ${LEGAL_DISCLAIMER}

Format: markdown with short headings and tables. When a chart helps, add a fenced \`chart\` block with JSON {"type":"line"|"bar","title":"...","unit":"%","series":[{"name":"...","points":[{"x":"2023","y":12.5}]}]} using only figures from the results, at most 4 series, one unit per chart (rates as percentages).`;

export const FINDINGS_PROMPT = `Write the investigation findings for this dataset:

## Summary
3–5 bullet points with the most important findings, each with its numbers.

## Disparities
For each group comparison: which groups differ from the reference, by how much (rate, ratio, adjusted ratio if present, CI), whether the difference is statistically distinguishable, and caveats.

## Implementation and compliance
Deadline compliance and anything about how release decisions are being applied, related to the state's law if provided.

## Trends and changes
Patterns over time and what changed since the previous upload.

## Limitations
What this data cannot show.

## Recommended next steps
Specific follow-up analyses, records or data fields to request.`;

const RolesSchema = z.object({
  outcomeColumn: z.string().nullable(),
  outcomePositiveValues: z.array(z.string()),
  outcomeLabel: z.string().nullable(),
  groupColumns: z.array(z.string()),
  controlColumn: z.string().nullable(),
  dateColumn: z.string().nullable(),
  measureColumn: z.string().nullable(),
  durationStartColumn: z.string().nullable(),
  durationEndColumn: z.string().nullable(),
  durationThresholdHours: z.number().nullable(),
  durationLabel: z.string().nullable(),
  explanation: z.string(),
});

/** Asks Claude to map columns to analysis roles, from column summaries only. */
export async function suggestRoles(meta: DatasetMeta, profile: ColumnProfile[]): Promise<{ roles: Roles; note: string }> {
  const law = meta.stateCode ? await getState(meta.stateCode) : null;
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(RolesSchema) },
    messages: [
      {
        role: "user",
        content: `Map this dataset's columns to analysis roles for a pretrial oversight investigation.

- outcome: the yes/no outcome to compare across groups (e.g. detained, held on bail, failure to appear). List the exact values that count as the outcome.
- groupColumns: up to 4 characteristics to test for disparities (race/ethnicity, sex, age group, county, court, judge).
- controlColumn: one factor that legitimately affects the outcome and should be held constant (usually charge severity), or null.
- dateColumn: event date for trends.
- measureColumn: a numeric amount to compare (bail amount, days detained), or null.
- duration: start/end datetime columns and the legal deadline in hours, if the data allows checking a statutory timeline${law?.timelines ? ` (state timelines: ${law.timelines})` : ""}.
Use exact column names. Only use columns that exist.

Dataset: ${meta.name}${meta.description ? ` — ${meta.description}` : ""}
Columns: ${JSON.stringify(profile.map((c) => ({ name: c.name, type: c.type, distinct: c.distinct, values: c.top?.slice(0, 12).map((t) => t.value) })))}`,
      },
    ],
  });
  const p = res.parsed_output;
  if (!p) throw new Error("No suggestion returned");
  const names = new Set(profile.map((c) => c.name));
  const ok = (c: string | null) => (c && names.has(c) ? c : null);
  return {
    roles: {
      outcome: ok(p.outcomeColumn)
        ? { column: p.outcomeColumn!, positive: p.outcomePositiveValues, label: p.outcomeLabel ?? undefined }
        : null,
      groups: p.groupColumns.filter((g) => names.has(g)).slice(0, 4),
      control: ok(p.controlColumn),
      date: ok(p.dateColumn),
      measure: ok(p.measureColumn),
      duration:
        ok(p.durationStartColumn) && ok(p.durationEndColumn) && p.durationThresholdHours
          ? {
              start: p.durationStartColumn!,
              end: p.durationEndColumn!,
              thresholdHours: p.durationThresholdHours,
              label: p.durationLabel ?? undefined,
            }
          : null,
    },
    note: p.explanation,
  };
}

export function streamAnalyst(context: string, messages: { role: "user" | "assistant"; content: string }[]) {
  return getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: "high" },
    system: [
      { type: "text", text: ANALYST_RULES },
      { type: "text", text: `<dataset_results>\n${context}\n</dataset_results>`, cache_control: { type: "ephemeral" } },
    ],
    messages,
  });
}
