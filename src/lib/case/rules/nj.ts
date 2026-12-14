import { scorePsa } from "../../psa";
import type { Cite, Path, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";

const C = (cite: string, url: string): Cite => ({ cite, url });
const CJRA = "https://pub.njleg.gov/bills/2014/PL14/31_.PDF";
const S15 = C("N.J.S.A. 2A:162-15, -17", CJRA);
const S16 = C("N.J.S.A. 2A:162-16, -23", CJRA);
const S19 = C("N.J.S.A. 2A:162-19", CJRA);
const S22 = C("N.J.S.A. 2A:162-22", CJRA);
const S20f = C("N.J.S.A. 2A:162-19(g), -20(f), as amended by P.L.2022, c.43", "https://pub.njleg.gov/Bills/2022/PL22/43_.HTM");
const DMF: Cite = { ...C("N.J. Judiciary, Pretrial Release Recommendation Decision Making Framework (Nov. 2024)", "https://www.njcourts.gov/sites/default/files/decmakframwork.pdf"), doc: { author: "New Jersey Judiciary", title: "Pretrial release recommendation decision making framework (DMF)", published: "2024-11" } };
const RFD: Cite = { ...C("N.J. Judiciary, PSA New Jersey Risk Factor Definitions (2018-2019)", "https://www.njcourts.gov/sites/default/files/psariskfactor.pdf"), doc: { author: "New Jersey Judiciary", title: "Public Safety Assessment: New Jersey risk factor definitions", published: "2018-12" } };
const R331 = C("N.J. Ct. R. 3:3-1 (secondary copy, unverified)", "https://www.courtrules.net/new_jersey/new-jersey-criminal/rule-3-3-1");

/** DMF levels, lowest to highest. */
const LEVELS = ["Release on own recognizance (ROR)", "Release with Pretrial Monitoring Level 1", "Release with Pretrial Monitoring Level 2", "Release with Pretrial Monitoring Level 3", "Release with PML 3 + electronic monitoring or home detention", "No Release Recommended"] as const;
const NRR = 5;
/** DMF matrix [FTA][NCA] -> level index. Combinations left blank in the published matrix are undefined. */
const MATRIX: Record<number, Record<number, number>> = {
  1: { 1: 0, 2: 0 },
  2: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 3 },
  3: { 2: 1, 3: 1, 4: 2, 5: 3, 6: NRR },
  4: { 2: 1, 3: 1, 4: 2, 5: 3, 6: NRR },
  5: { 2: 2, 3: 2, 4: 3, 5: 4, 6: NRR },
  6: { 4: NRR, 5: NRR, 6: NRR },
};

function evaluate(c: CaseFacts): StateOutcome {
  const psa = scorePsa(c.psa);
  const { fta, nca } = psa.scaled;
  /** Detention-eligible: any indictable crime (a felony-level charge) or a domestic-violence disorderly persons offense. */
  const eligible = c.level === "felony" || has(c, "domestic_violence");
  const presumed = has(c, "capital_or_murder", "life_sentence_possible");

  // Walk the DMF steps.
  const trail: string[] = [];
  let level: number;
  let final = false;
  if (has(c, "capital_or_murder")) {
    level = NRR;
    final = true;
    trail.push("Step 2: murder is on the murder/life-term list, so the recommendation is No Release.");
  } else if (has(c, "violent") && has(c, "firearm")) {
    level = NRR;
    final = true;
    trail.push("Step 4: a listed violent charge (e.g. aggravated assault, robbery, burglary) together with a firearm charge gives No Release, if the exact statutes are on the DMF lists.");
  } else if (fta === 6 || nca === 6) {
    level = NRR;
    trail.push(`Step 5: an FTA or NCA score of 6 gives a preliminary No Release.`);
  } else if (psa.violenceFlag && has(c, "violent")) {
    level = NRR;
    trail.push("Step 6: the violence flag plus a violent current charge gives a preliminary No Release.");
  } else {
    const row = MATRIX[fta];
    const cell = row[nca];
    if (cell !== undefined) {
      level = cell;
      trail.push(`Step 9: the matrix cell for FTA ${fta} and NCA ${nca} is "${LEVELS[level]}".`);
    } else {
      // Blank in the published matrix (likely a combination the PSA can't produce): use the nearest filled cell in the row.
      const near = Object.keys(row).map(Number).sort((a, b) => Math.abs(a - nca) - Math.abs(b - nca))[0];
      level = row[near];
      trail.push(`Step 9: FTA ${fta} with NCA ${nca} is blank in the published matrix; the nearest cell (NCA ${near}) is "${LEVELS[level]}".`);
    }
    if (has(c, "firearm") && level < NRR) {
      level += 1;
      trail.push("Step 11: many firearm possession charges (e.g. unlawful handgun possession) raise the recommendation one level.");
    }
  }
  if (!final && !eligible && level >= 4) {
    level = 3;
    trail.push("Step 12: the charge is not eligible for detention, so the recommendation is capped at PML 3 (\"not legally eligible for detention\").");
  }
  const notes: string[] = [];
  if (!final && has(c, "violent", "sex_offense")) notes.push("Step 7 makes some charges (sexual assault, first-degree robbery, carjacking, manslaughter, home invasion burglary) a final No Release.");
  if (!final && has(c, "violent") && c.level === "felony") notes.push("Step 10 raises the recommendation one level for first- or second-degree violent crimes under the No Early Release Act.");
  notes.push("Step 8 gives a preliminary No Release if the person had two separate pending arrests (not captured here).");

  const recommendation = LEVELS[level];
  const steps: Step[] = [
    {
      stage: "Before seeing a judge",
      text: "If police charge by summons, the person is released and the pretrial law doesn't apply. On a complaint-warrant (required or presumed for charges such as murder, robbery, sexual assault, carjacking and many gun crimes), the person is held for a risk assessment.",
      cites: [R331],
    },
    {
      stage: "Risk assessment",
      text: `Pretrial Services scores the PSA. Estimated here: FTA ${fta}, NCA ${nca}, violence flag ${psa.violenceFlag ? "yes" : "no"}. The Decision Making Framework turns this and the charges into a recommendation: ${recommendation}.`,
      cites: [DMF, RFD],
    },
    {
      stage: "Release decision (within 48 hours)",
      text: "The judge must use the least restrictive option: recognizance, then non-monetary conditions, then money bail only as a last resort and only to secure appearance, never to keep someone in jail. A judge who departs from the recommendation must explain why.",
      cites: [S15, S16],
    },
  ];
  if (eligible)
    steps.push({
      stage: "Detention",
      text: presumed
        ? "Detention is presumed for murder and charges carrying a life sentence. The person can rebut it by a preponderance; then the prosecutor must prove by clear and convincing evidence that no conditions would work."
        : `The prosecutor may move to detain without bail. The judge orders detention only on clear and convincing evidence that no conditions would assure appearance, safety and non-obstruction. The hearing is at first appearance or within 3 working days.${has(c, "firearm") ? " For Graves Act gun charges, a No Release recommendation can count as evidence against release." : ""}`,
      cites: has(c, "firearm") ? [S19, S20f] : [S19],
    });
  else
    steps.push({ stage: "Detention", text: "Not available: a non-domestic-violence disorderly persons offense can't lead to detention.", cites: [S19] });
  steps.push({
    stage: "If held",
    text: "A held person (including one held because they can't post bail) must be indicted within 90 days and tried within 180 days of indictment, excluding allowed delays, and released after 2 years if the prosecutor isn't ready.",
    cites: [S22],
  });

  const path: Path = presumed ? "detention-presumed" : eligible && level === NRR ? "detention-possible" : "release-conditions";
  return {
    code: "NJ",
    name: "New Jersey",
    system: "Risk-based: PSA plus a published Decision Making Framework; money bail only as a last resort; prosecutor can seek detention.",
    path,
    headline: presumed
      ? "Detention presumed (murder or life-sentence charge)"
      : level === NRR && eligible
        ? "No Release recommended; prosecutor likely to seek detention"
        : recommendation,
    heldForMoney: "rare",
    heldWithoutBail: eligible ? "possible" : "no",
    steps,
    psa: { result: psa, recommendation: `${recommendation}. ${trail.join(" ")}`, cites: [DMF] },
    caveats: [
      ...notes,
      "New Jersey scores the PSA with its own risk-factor definitions and court records; this estimate uses the answers entered here.",
    ],
  };
}

export const NJ: StateRules = {
  code: "NJ",
  name: "New Jersey",
  asOf: "2026-12",
  gaps: [
    "Court Rules 3:3-1 and 3:4A were read from a secondary copy.",
    "The DMF's charge lists are statute-specific; this tool matches them by charge type.",
  ],
  evaluate,
};
