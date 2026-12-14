import { scorePsa } from "../../psa";
import type { Cite, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";
import { citesOf, list, maybe, sure, type Hit } from "./helpers";

const C = (cite: string, url: string): Cite => ({ cite, url });
const ilcs = (sec: string) => C(`725 ILCS 5/${sec}`, `https://ftp.ilga.gov/ILCS/Ch%200725/Act%200005/072500050K${sec}.html`);
const S15 = ilcs("110-1.5");
const S2 = ilcs("110-2");
const S5 = ilcs("110-5");
const S6 = ilcs("110-6");
const S61 = ilcs("110-6.1");
const S1 = ilcs("110-1");
const S109 = ilcs("109-1");
const OSPS: Cite = {
  ...C("Office of Statewide Pretrial Services, 2025 Annual Report", "https://www.ilosps.gov/Resources/a56cd1fa-8db8-438e-a0bd-73aca1b0d982/2025%20OSPS%20Annual%20Report.pdf"),
  doc: { author: "Illinois Office of Statewide Pretrial Services", title: "2025 annual report", published: "2025" },
};
const COOK: Cite = {
  ...C("Circuit Court of Cook County, Pretrial Services Division", "https://www.cookcountycourtil.gov/apd-pretrial-services-division"),
  doc: { author: "Circuit Court of Cook County", title: "Adult Probation Department: Pretrial Services Division", published: null },
};

/** 725 ILCS 5/110-6.1(a) detention-eligible charges, mapped onto the case. */
function eligible(c: CaseFacts): Hit[] {
  const felony = c.level === "felony";
  const hits: Hit[] = [];
  if (has(c, "capital_or_murder")) hits.push(sure("first degree murder is a forcible felony, (a)(1.5)", S61));
  else if (felony && has(c, "violent")) hits.push(maybe("forcible felony (e.g. aggravated battery, robbery, or a felony involving great bodily harm), (a)(1.5)", S61));
  if (has(c, "sex_offense")) hits.push(maybe("Article 11 sex offense other than prostitution-type offenses, (a)(5)", S61));
  if (has(c, "protective_order_violation")) hits.push(sure("violation of an order of protection or no-contact order, (a)(3)", S61));
  if (has(c, "domestic_violence")) hits.push(maybe("domestic battery or aggravated domestic battery, (a)(4)", S61));
  if (has(c, "firearm") && felony) hits.push(maybe("listed firearm offense (possession offenses only if non-probationable), (a)(6)", S61));
  if (felony && has(c, "dui")) hits.push(maybe("listed aggravated DUI (e.g. causing great bodily harm), (a)(6.5)", S61));
  if (felony && has(c, "drug_distribution")) hits.push(maybe("non-probationable felony (many Class X and Class 1 drug delivery offenses), (a)(1)", S61));
  if (felony && has(c, "property")) hits.push(maybe("residential burglary, (a)(6)", S61));
  if (felony) hits.push(maybe("willful flight: any felony above Class 4, if the state shows a high likelihood of intentional flight, (a)(8)", S61));
  return hits;
}

function evaluate(c: CaseFacts): StateOutcome {
  const e = eligible(c);
  const danger = e.filter((h) => !h.text.startsWith("willful flight"));
  const sureE = e.some((h) => h.sure);
  const psa = scorePsa(c.psa);
  const steps: Step[] = [];

  steps.push({
    stage: "First appearance",
    text: "The person must be brought before a judge without unnecessary delay, and within 48 hours. Everyone is presumed entitled to release on their own recognizance; the state must prove by clear and convincing evidence that any added condition is needed.",
    cites: [S109, S2],
  });
  steps.push({
    stage: "Risk assessment",
    text: `Use is optional and no tool is statewide. The Office of Statewide Pretrial Services (83 of 102 counties) uses the VPRAI-R, not the PSA. Cook County uses the PSA; if this case were in Cook County the estimate would be FTA ${psa.scaled.fta}, NCA ${psa.scaled.nca}, violence flag ${psa.violenceFlag ? "yes" : "no"}. A risk score can never be the only basis for detention.`,
    cites: [S5, OSPS, COOK],
  });
  steps.push({
    stage: "Money bail",
    text: "Not available. Illinois abolished money bail in September 2023, and inability to pay for a condition can't be used to detain anyone.",
    cites: [S15, S5],
  });
  if (e.length)
    steps.push({
      stage: "Detention",
      text: `${danger.length ? (sureE ? "Eligible" : "Possibly eligible") : "Eligible only on willful-flight grounds"}: ${list(e)}. The state must file a verified petition and prove by clear and convincing evidence that the proof is evident, that the person poses a real and present threat (or a high likelihood of willful flight), and that no conditions can prevent it. The hearing is immediate, or within 24-48 hours if continued. An isolated missed court date is not evidence of willful flight.`,
      cites: [...citesOf(e), S1],
    });
  else
    steps.push({ stage: "Detention", text: "Not available for this charge: it isn't on the detention-eligible list, so the person must be released (with conditions if needed).", cites: [S61] });
  if (c.psa.pendingCharge)
    steps.push({
      stage: "Already on release",
      text: "If the person was on pretrial release and is charged with a new felony or Class A misdemeanor, the state can ask the court to revoke release.",
      cites: [S6],
    });
  steps.push({ stage: "If held", text: "A detained person must be brought to trial within 90 days.", cites: [S61] });

  const path = e.length ? "detention-possible" : "release-required";
  return {
    code: "IL",
    name: "Illinois",
    system: "No money bail; release presumed; detention only for listed charges on a prosecutor's petition and clear and convincing evidence.",
    path,
    headline: e.length
      ? `Release presumed; detention ${danger.length ? "possible" : "possible only for willful flight"} if the state files and proves its petition`
      : "Release required (no money bail; not detention-eligible)",
    heldForMoney: "no",
    heldWithoutBail: e.length ? "possible" : "no",
    steps,
    psa: { result: psa, recommendation: "Only where the county uses the PSA (e.g. Cook County); its decision-making framework is not published.", cites: [COOK] },
    caveats: ["Detention eligibility turns on the exact offense and class (for example whether a felony is non-probationable)."],
  };
}

export const IL: StateRules = {
  code: "IL",
  name: "Illinois",
  asOf: "2026-12",
  gaps: ["Cook County's PSA decision-making framework is not published.", "When criminal history makes a felony non-probationable was not compiled."],
  evaluate,
};
