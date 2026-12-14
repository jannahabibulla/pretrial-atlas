/** Markdown report of one or two PSA simulations, for the shared APA PDF renderer. */
import type { CitationRegistry } from "./citations";
import { PSA_SOURCE, SCALES, scorePsa, whatIf, type Outcome, type PsaInputs } from "./psa";

const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

const OUT: Record<Outcome, string> = { fta: "Failure to appear (FTA)", nca: "New criminal arrest (NCA)", nvca: "New violent criminal activity (NVCA)" };
const src = `[${PSA_SOURCE.title}](${PSA_SOURCE.url})`;

export const psaRefs: CitationRegistry = {
  [PSA_SOURCE.url]: { kind: "report", url: PSA_SOURCE.url, title: "How the PSA works", author: PSA_SOURCE.author, published: null },
};

function profile(name: string, i: PsaInputs) {
  const r = scorePsa(i);
  const rows = r.lines
    .map((l) => `| ${l.factor} | ${l.response} | ${(["fta", "nca", "nvca"] as const).map((o) => (l.points[o] === null ? "–" : `${l.points[o]} of ${l.max[o]}`)).join(" | ")} |`)
    .join("\n");
  const changes = whatIf(i);
  return [
    `## ${name}`,
    `**Result.** FTA scaled score **${r.scaled.fta}** of 6 (${pts(r.raw.fta)}); NCA scaled score **${r.scaled.nca}** of 6 (${pts(r.raw.nca)}); NVCA violence flag **${r.violenceFlag ? "Yes" : "No"}** (${pts(r.raw.nvca)}, scaled ${r.scaled.nvca}). Lower scores indicate a greater likelihood of pretrial success (Advancing Pretrial Policy & Research, n.d.).`,
    `*Table: ${name}, points by PSA factor*`,
    `| Factor | Response | FTA | NCA | NVCA |\n|---|---|---|---|---|\n${rows}\n| **Total** | | **${r.raw.fta}** | **${r.raw.nca}** | **${r.raw.nvca}** |`,
    changes.length
      ? `**What would change the result** (one answer at a time):\n\n${changes
          .map((c) => {
            const parts = [
              c.fta ? `FTA ${c.fta > 0 ? "+" : ""}${c.fta} (to ${c.result.scaled.fta})` : null,
              c.nca ? `NCA ${c.nca > 0 ? "+" : ""}${c.nca} (to ${c.result.scaled.nca})` : null,
              c.flag !== null ? `violence flag ${c.flag ? "raised" : "removed"}` : null,
            ].filter(Boolean);
            return `- ${c.change}: ${parts.join(", ")}`;
          })
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function buildPsaReport(a: PsaInputs, b?: PsaInputs | null) {
  const parts = [
    `This report simulates the Public Safety Assessment (PSA), an actuarial assessment that uses nine factors to predict three pretrial outcomes: failure to appear, new criminal arrest, and new violent criminal activity. Points come from the factor weights and scaled-score tables published in ${src}.`,
    profile(b ? "Profile A" : "Simulated profile", a),
  ];
  if (b) {
    parts.push(profile("Profile B", b));
    const ra = scorePsa(a);
    const rb = scorePsa(b);
    const diff = ra.lines
      .map((l, k) => ({ l, m: rb.lines[k] }))
      .filter(({ l, m }) => l.response !== m.response)
      .map(({ l, m }) => `- ${l.factor}: A "${l.response}", B "${m.response}"`);
    parts.push(
      `## Comparison`,
      `*Table: Profile A and Profile B scores*`,
      `| Score | Profile A | Profile B |\n|---|---|---|\n| FTA (1-6) | ${ra.scaled.fta} | ${rb.scaled.fta} |\n| NCA (1-6) | ${ra.scaled.nca} | ${rb.scaled.nca} |\n| NVCA flag | ${ra.violenceFlag ? "Yes" : "No"} | ${rb.violenceFlag ? "Yes" : "No"} |`,
      diff.length ? `**Answers that differ:**\n\n${diff.join("\n")}` : "The two profiles have the same answers.",
    );
  }
  parts.push(
    `## How Points Become Scores`,
    ...(["fta", "nca", "nvca"] as const).map(
      (o) =>
        `*Table: ${OUT[o]}, total points to scaled score*\n\n| Total points | Scaled score |\n|---|---|\n${SCALES[o]
          .map(([lo, hi, s]) => `| ${lo === hi ? lo : `${lo}-${hi}`} | ${s}${o === "nvca" ? (s >= 4 ? " (flag: yes)" : " (flag: no)") : ""} |`)
          .join("\n")}`,
    ),
    `## Limits of This Simulation`,
    `- Local systems must adopt a Release Conditions Matrix that matches PSA scores to release conditions; this simulation does not recommend any release decision (Advancing Pretrial Policy & Research, n.d.).`,
    `- The PSA does not replace judicial discretion. Judges weigh it with other information.`,
    `- Real PSA scoring uses official criminal-history records and each jurisdiction's definitions (for example, which offenses count as violent). This is an educational simulation, not an official PSA calculation.`,
    `- Source: ${src}.`,
  );
  return { title: "Public Safety Assessment (PSA) Simulation", markdown: parts.join("\n\n"), extraRefs: psaRefs };
}
