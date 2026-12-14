import { scorePsa } from "../../psa";
import type { Cite, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";

const C = (cite: string, url: string): Cite => ({ cite, url });
const krs = (n: string, id: number) => C(`KRS ${n}`, `https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=${id}`);
const K066 = krs("431.066", 40904);
const K520 = krs("431.520", 43540);
const K525 = krs("431.525", 39565);
const K510 = krs("431.510", 55456);
const CONST16 = C("Ky. Const. § 16", "https://apps.legislature.ky.gov/law/constitution/Constitution/ViewConstitution?rsn=18");
const RCR402 = C("RCr 4.02 (secondary copy, unverified)", "https://www.courtrules.net/kentucky/kentucky-criminal-procedure/rule-4-02");
const RCR440 = C("RCr 4.40 (secondary copy, unverified)", "https://www.courtrules.net/kentucky/kentucky-criminal-procedure/rule-4-40");
const O2522 = C("Ky. Sup. Ct. Order 2025-22 (Pre-Arraignment Release Protocol, eff. June 2, 2025)", "https://www.kycourts.gov/Courts/Supreme-Court/Supreme%20Court%20Orders/202522.pdf");
const O1720 = C("Ky. Sup. Ct. Order 2017-20 (Judicial Guidelines for Pretrial Release)", "https://www.kycourts.gov/Courts/Supreme-Court/Supreme%20Court%20Orders/201720.PDF");

function evaluate(c: CaseFacts): StateOutcome {
  const felony = c.level === "felony";
  const psa = scorePsa(c.psa);
  const capital = has(c, "capital_or_murder");
  /** Pre-Arraignment Release: non-violent, non-sexual misdemeanor or Class D felony, with exclusions. */
  const parExcluded =
    has(c, "violent", "sex_offense", "capital_or_murder", "firearm", "domestic_violence", "protective_order_violation", "witness_intimidation") ||
    (felony && has(c, "drug_possession", "drug_distribution")) ||
    c.psa.pendingCharge ||
    c.onProbationOrParole;
  const steps: Step[] = [];

  steps.push({
    stage: "Before seeing a judge",
    text: parExcluded
      ? "Not eligible for release by Pretrial Services before arraignment (violent, sexual or drug-felony charge, or arrested while on release or probation). The judge gets the risk assessment within 24 hours of booking."
      : `Possibly released by Pretrial Services before seeing a judge, on own recognizance, if the charge is a non-violent, non-sexual misdemeanor${felony ? " or Class D felony" : ""} not on the excluded list and the PSA rates the person low or moderate on both failure to appear and new arrest${felony ? " (a Class D felony scored moderate on both is excluded)" : ""}. Otherwise the judge gets the assessment within 24 hours.`,
    cites: [O2522],
  });
  steps.push({
    stage: "Risk assessment",
    text: `Pretrial Services runs the PSA statewide. Estimated here: FTA ${psa.scaled.fta} of 6 (${psa.raw.fta} points), NCA ${psa.scaled.nca} of 6 (${psa.raw.nca} points). Kentucky turns raw scores into low, moderate or high risk, but the cut-points aren't published, so this tool can't say which level applies.`,
    cites: [O1720, O2522],
  });
  steps.push({
    stage: "Release decision",
    text:
      "The judge decides the risk level, weighing the PSA with the factors in KRS 431.525. If the judge finds the person low risk, the law requires release on own recognizance or unsecured bond; if moderate, the same, with GPS, drug testing or supervision considered. " +
      "If the judge finds a flight risk or danger (usually high risk), secured money bail (cash, 10% deposit or property) may be set. The judge must consider ability to pay. For-profit bail bonding is banned in Kentucky.",
    cites: [K066, K520, K525, K510],
  });
  steps.push({
    stage: "Detention without bail",
    text: capital
      ? "Possible: bail can be denied for a capital offense when the proof is evident or the presumption great; the prosecution carries the burden."
      : "Not allowed: Kentucky permits denying bail only for capital offenses. A person can still be held if they can't pay the bail set.",
    cites: [CONST16, RCR402],
  });
  steps.push({
    stage: "If held",
    text: "If the person is still held 24 hours after conditions are set because they can't meet them, the judge must review the conditions on request. Jail time earns a $100-a-day credit toward bail (with exceptions).",
    cites: [RCR440, K066],
  });

  return {
    code: "KY",
    name: "Kentucky",
    system: "PSA statewide; low and moderate risk must be released without money; money bail possible for higher risk; denial of bail only for capital offenses.",
    path: capital ? "detention-possible" : "money-bail-possible",
    headline: capital
      ? "Bail can be denied (capital offense); otherwise conditions or money bail"
      : "Release without money if the judge finds low or moderate risk; money bail possible if high",
    heldForMoney: "possible",
    heldWithoutBail: capital ? "possible" : "no",
    steps,
    psa: { result: psa, recommendation: "Low or moderate risk: release on recognizance or unsecured bond required (KRS 431.066). High risk: secured bail possible. Kentucky's score-to-level cut-points are not published.", cites: [O1720] },
    caveats: ["Kentucky's Class D felony and Appendix A exclusions from pre-arraignment release depend on the exact charge."],
  };
}

export const KY: StateRules = {
  code: "KY",
  name: "Kentucky",
  asOf: "2026-12",
  gaps: [
    "Kentucky's PSA raw-score cut-points for low, moderate and high risk are not published, so the risk level can't be estimated.",
    "Criminal Rules (RCr) were read from a secondary copy.",
  ],
  evaluate,
};
