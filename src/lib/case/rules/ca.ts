import { scorePsa } from "../../psa";
import type { Cite, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";

const C = (cite: string, url: string): Cite => ({ cite, url });
const pc = (n: string) => C(`Cal. Penal Code § ${n}`, `https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=PEN&sectionNum=${n}`);
const HUMPHREY = C("In re Humphrey (2021) 11 Cal.5th 135", "https://www4.courts.ca.gov/opinions/archive/S247278.PDF");
const KOWALCZYK = C("In re Kowalczyk (Cal. Apr. 30, 2026, S277910)", "https://www4.courts.ca.gov/opinions/archive/S277910.PDF");
const ART12 = C("Cal. Const. art. I, § 12 (as quoted in In re Kowalczyk)", "https://www4.courts.ca.gov/opinions/archive/S277910.PDF");
const JC: Cite = { ...C("Judicial Council of California, Pretrial Services Program: Year 4 Report (Apr. 2026)", "https://courts.ca.gov/system/files/legislative-reports/lr-2026-pretrial-release-program-ba2024-ch22.pdf"), doc: { author: "Judicial Council of California", title: "Pretrial services program: Year 4 report to the Legislature", published: "2026-04-24" } };

function evaluate(c: CaseFacts): StateOutcome {
  const felony = c.level === "felony";
  const capital = has(c, "capital_or_murder");
  const violentFelony = felony && has(c, "violent", "sex_offense", "capital_or_murder");
  const hearing1270 = (felony && has(c, "violent", "sex_offense", "firearm", "capital_or_murder")) || has(c, "domestic_violence", "witness_intimidation", "protective_order_violation");
  const noOrWithoutHearing = violentFelony || (felony && c.onProbationOrParole) || c.psa.ftaRecent >= 2;
  const psa = scorePsa(c.psa);
  const steps: Step[] = [];

  steps.push({
    stage: "Before seeing a judge",
    text: felony
      ? `The person can post bail from the county bail schedule right away, unless a judge changes it.${hearing1270 ? " For this kind of charge, release below the schedule or on own recognizance requires a hearing in open court with two court days' notice to the prosecutor." : ""} Arraignment must happen within 48 hours, not counting Sundays and holidays.`
      : `Police generally must cite and release adults arrested for misdemeanors, unless an exception applies (for example a danger to others, likely failure to appear, or an outstanding warrant).${has(c, "domestic_violence", "protective_order_violation") ? " Domestic violence and protective-order arrests go before a judge." : ""}`,
    cites: felony ? [pc("1269b"), ...(hearing1270 ? [pc("1270.1")] : []), pc("825")] : [pc("853.6")],
  });
  steps.push({
    stage: "Risk assessment",
    text: `No statewide tool. Each county picks one: the PSA in 37 counties, others in the rest. Judges aren't required to follow the scores. If the county uses the PSA, the estimate here is FTA ${psa.scaled.fta}, NCA ${psa.scaled.nca}, violence flag ${psa.violenceFlag ? "yes" : "no"}; how that maps to a recommendation is set locally.`,
    cites: [JC, pc("1320.35")],
  });
  steps.push({
    stage: "Release decision",
    text:
      (felony ? "" : "A person charged with a misdemeanor is presumptively entitled to release on own recognizance. ") +
      "Under In re Humphrey, the judge must consider nonfinancial conditions first and the person's ability to pay. Money bail may be set only if needed and must be reasonably attainable; the person must show they can't pay with reliable evidence." +
      (noOrWithoutHearing ? " Own-recognizance release for this person needs a hearing in open court (violent felony, felony probation or parole, or repeated missed court dates)." : ""),
    cites: [HUMPHREY, KOWALCZYK, ...(felony ? [] : [pc("1270")]), ...(noOrWithoutHearing ? [pc("1319")] : [])],
  });
  steps.push({
    stage: "Detention without bail",
    text: capital
      ? "Bail can be denied for a capital crime when the proof is evident or the presumption great, and for violent felonies on clear and convincing evidence of a substantial likelihood of great bodily harm to others."
      : violentFelony
        ? "Possible: for a violent or sexual-assault felony, bail can be denied on clear and convincing evidence of a substantial likelihood of great bodily harm to others, and Humphrey requires a finding that no nonfinancial condition would be enough."
        : felony
          ? "Only if the person threatened great bodily harm and is likely to carry it out (art. I, § 12(c)). Otherwise detention without bail isn't allowed."
          : "Not allowed: a misdemeanor can't lead to detention without bail.",
    cites: felony ? [ART12, KOWALCZYK, HUMPHREY] : [ART12],
  });
  steps.push({
    stage: "If held",
    text: "A person held on bail they haven't posted gets an automatic bail review within 5 days. A felony preliminary hearing is due within 10 court days of arraignment.",
    cites: [pc("1270.2"), pc("859b")],
  });

  const path = capital || violentFelony ? "detention-possible" : felony ? "money-bail-possible" : "release-conditions";
  return {
    code: "CA",
    name: "California",
    system: "Money bail allowed but must be affordable and a last resort (Humphrey); detention only for violent felonies or threats; risk tools vary by county.",
    path,
    headline:
      path === "detention-possible"
        ? "Detention possible on clear and convincing evidence; otherwise conditions or affordable bail"
        : felony
          ? "Release on conditions or bail the person can afford; scheduled bail can be posted before arraignment"
          : "Own-recognizance release presumed",
    heldForMoney: felony ? "possible" : "rare",
    heldWithoutBail: path === "detention-possible" ? "possible" : felony ? "possible" : "no",
    steps,
    psa: { result: psa, recommendation: "No statewide decision framework; recommendations are set by each county.", cites: [JC] },
    caveats: [
      "County bail schedules and county pretrial practices differ widely.",
      felony && !violentFelony ? "A nonviolent felony can be denied bail only on a specific threat of great bodily harm, which this form doesn't capture." : "",
    ].filter(Boolean),
  };
}

export const CA: StateRules = {
  code: "CA",
  name: "California",
  asOf: "2026-12",
  gaps: [
    "Penal Code text was read from a secondary copy (the official site blocked automated access); citations point to the official pages.",
    "County release frameworks and PSA score mappings were not available.",
  ],
  evaluate,
};
