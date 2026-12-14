/** Markdown report of a case comparison, for the shared APA PDF renderer. */
import type { CitationRegistry } from "../citations";
import { CHARGE_TAGS, type CaseFacts } from "./types";
import { PATH_LABEL, type Cite, type StateOutcome } from "./outcome";
import { rulesFor } from "./rules";

const YN = { yes: "Yes", no: "No", possible: "Possible", rare: "Rare (last resort)" } as const;
const link = (c: Cite) => `[${c.cite}](${c.url})`;
const esc = (s: string) => s.replace(/\|/g, "\\|");

/** One reference per URL. Documents get APA report entries; laws and cases are listed by citation. */
export function caseRefs(outcomes: StateOutcome[]): CitationRegistry {
  const byUrl = new Map<string, Cite[]>();
  for (const o of outcomes) for (const c of [...o.steps.flatMap((s) => s.cites ?? []), ...(o.psa?.cites ?? [])]) byUrl.set(c.url, [...(byUrl.get(c.url) ?? []), c]);
  const reg: CitationRegistry = {};
  for (const [url, cites] of byUrl) {
    const doc = cites.find((c) => c.doc)?.doc;
    if (doc) reg[url] = { kind: "report", url, author: doc.author, title: doc.title, published: doc.published };
    else reg[url] = { kind: "law", url, citation: [...new Set(cites.map((c) => c.cite))].join("; ") };
  }
  return reg;
}

export function describeCase(c: CaseFacts) {
  const tags = c.tags.map((t) => CHARGE_TAGS[t].toLowerCase());
  const record = [
    c.psa.priorMisdemeanor && "prior misdemeanor conviction",
    c.psa.priorFelony && "prior felony conviction",
    c.psa.priorViolent && `${c.psa.priorViolent === 3 ? "3 or more" : "1 or 2"} prior violent convictions`,
    c.psa.priorIncarceration && "prior jail or prison sentence",
    c.psa.ftaRecent && `${c.psa.ftaRecent === 2 ? "2 or more" : "1"} missed court date(s) in the past 2 years`,
    c.psa.ftaOld && "a missed court date more than 2 years ago",
  ].filter(Boolean);
  return [
    `${c.level === "felony" ? "Felony" : "Misdemeanor"}${c.charge ? `: ${c.charge}` : ""}${tags.length ? ` (${tags.join("; ")})` : ""}.`,
    `Age ${c.psa.age}.${c.psa.pendingCharge ? " On pretrial release for another case." : ""}${c.onProbationOrParole ? " On probation or parole." : ""}`,
    `Record: ${record.length ? record.join("; ") : "none entered"}.`,
  ].join(" ");
}

export function buildCaseReport(c: CaseFacts, outcomes: StateOutcome[]) {
  const table = [
    "| State | Where the rules point | Held because they can't pay? | Held with no bail option? |",
    "| --- | --- | --- | --- |",
    ...outcomes.map((o) => `| ${o.name} | ${PATH_LABEL[o.path]}: ${esc(o.headline)} | ${YN[o.heldForMoney]} | ${YN[o.heldWithoutBail]} |`),
  ].join("\n");
  const sections = outcomes.map((o) => {
    const rules = rulesFor(o.code);
    return [
      `## ${o.name}`,
      `**How the system works.** ${o.system}`,
      `**Where the rules point.** ${o.headline}.`,
      o.psa ? `**PSA estimate.** FTA ${o.psa.result.scaled.fta} of 6, NCA ${o.psa.result.scaled.nca} of 6, violence flag ${o.psa.result.violenceFlag ? "yes" : "no"}. ${o.psa.recommendation}` : "",
      ...o.steps.map((s) => `**${s.stage}.** ${s.text}${s.cites?.length ? ` (${s.cites.map(link).join("; ")})` : ""}`),
      o.caveats.length || rules?.gaps.length ? `**Limits.** ${[...o.caveats, ...(rules?.gaps ?? [])].join(" ")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  });
  const markdown = [
    "This report runs one case through the pretrial release rules of several states. It shows where each state's statutes, court rules and published frameworks point; it does not predict what a particular judge would decide, and it is not legal advice.",
    `## The case${c.reference ? `: ${c.reference}` : ""}`,
    describeCase(c),
    "## Comparison",
    `*Table: Where each state's rules point for this case*\n\n${table}`,
    ...sections,
    "## About this comparison",
    "Rules are encoded from official statutes, court rules, court opinions and published frameworks, linked in each section. Charges are matched to rules by type (for example \"violent\" or \"firearm\"), but many rules turn on the exact statute, so a charge may fall inside or outside a rule depending on its exact section. Risk scores are estimates from the answers entered; real scores use official records and each jurisdiction's definitions. Local practice (county bail schedules, local matrices, pretrial services coverage) varies.",
  ].join("\n\n");
  return { title: "Pretrial Case Comparison", subtitle: c.reference || undefined, markdown, extraRefs: caseRefs(outcomes) };
}
